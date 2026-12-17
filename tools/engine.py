"""Run nginx and curl inside one disposable, network-isolated Docker container."""
import base64
import io
from pathlib import Path
import shlex
import shutil
import subprocess as sp
import tarfile
import tempfile

IMAGE = "nginx:alpine"


def certificate():
    if not shutil.which("openssl"):
        raise ValueError("Для HTTPS установи OpenSSL и проверь команду openssl version.")
    with tempfile.TemporaryDirectory() as tmp:
        cfg = Path(tmp, "lab.cnf")
        cfg.write_text("""[req]
distinguished_name=subject
prompt=no
x509_extensions=ext
[subject]
CN=campus.test
[ext]
subjectAltName=DNS:campus.test
basicConstraints=CA:FALSE
""")
        sp.run(["openssl", "req", "-x509", "-nodes", "-newkey", "rsa:2048",
                "-days", "1", "-config", str(cfg), "-keyout", "lab.key", "-out", "lab.crt"],
               cwd=tmp, check=True, capture_output=True, timeout=15)
        return {name: Path(tmp, name).read_bytes() for name in ("lab.key", "lab.crt")}


def probe(req):
    port = 8443 if req.tls else 8080
    scheme = "https" if req.tls else "http"
    args = ["curl", "-gsS", "--max-time", "2", "--max-filesize", "32768",
            "--resolve", f"{req.host}:{port}:127.0.0.1",
            "-H", "Host: " + req.host, "-D", "headers", "-o", "response"]
    if req.gzip:
        args.append("--compressed")
    if req.tls:
        args.extend(["--cacert", "lab.crt"])
    args.append(f"{scheme}://{req.host}:{port}{req.path}")
    wait = f"sleep {req.pause}\n" if req.pause else ""
    return wait + shlex.join(args) + """
printf 'RESULT '
base64 -w 0 headers
printf ' '
base64 -w 0 response
echo
"""


def archive(config, requests, syntax):
    data = io.BytesIO()
    files = {"site.conf": config}
    if any(req.tls for req in requests) or b"lab.crt" in config:
        files.update(certificate())
    script = """set -eu
nginx -t -p /tmp/ -c /tmp/nginx.conf
"""
    if not syntax:
        script += "nginx -p /tmp/ -c /tmp/nginx.conf\n"
        script += "".join(probe(req) for req in requests)
        script += "echo LOGS\ntail -c 8192 access.log\ntail -c 4096 error.log\n"
    files["test.sh"] = script.encode()
    with tarfile.open(fileobj=data, mode="w") as tar:
        for path in Path("infra").rglob("*"):
            if path.is_file() and not path.is_symlink():
                files[str(path.relative_to("infra"))] = path.read_bytes()
        for name, value in files.items():
            entry = tarfile.TarInfo(name)
            entry.size = len(value)
            tar.addfile(entry, io.BytesIO(value))
    return data.getvalue()


def execute(config, requests, syntax=False):
    if not shutil.which("docker"):
        raise ValueError("Не найден Docker. Установи и запусти Docker Desktop или Docker Engine.")
    args = ["docker", "run", "--rm", "-i", "--network", "none", "--read-only",
            "--user", "101:101", "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
            "--pids-limit", "32", "--memory", "128m", "--cpus", "1",
            "--tmpfs", "/tmp:rw,noexec,nosuid,size=32m,mode=1777",
            "--entrypoint", "timeout", IMAGE, "30", "sh", "-ec",
            "cd /tmp; tar xf -; sh test.sh"]
    payload = archive(config, requests, syntax)
    print("▶ nginx -t  ·  " + IMAGE, flush=True)
    proc = sp.run(args, input=payload, capture_output=True, timeout=140)
    if proc.returncode:
        if b"wrong version number" in proc.stderr:
            raise ValueError("Клиент начал TLS, а порт 8443 отвечает обычным HTTP. Проверь ssl в listen.")
        raise ValueError(proc.stderr.decode(errors="replace")[-1800:] +
                         "\nПроверь Docker, синтаксис и порты 8080 или 8443 в site.conf.")
    print("✓ Синтаксис верный")
    if syntax:
        return [], ""
    raw, sep, logs = proc.stdout.partition(b"LOGS\n")
    results = []
    for line in raw.splitlines():
        if not line.startswith(b"RESULT "):
            continue
        _, head, content = line.split(b" ", 2)
        lines = base64.b64decode(head).decode("latin1").splitlines()
        status = int(lines[0].split()[1])
        headers = {}
        for row in lines[1:]:
            name, _, value = row.partition(":")
            if name:
                key = name.lower()
                headers[key] = (headers[key] + ", " if key in headers else "") + value.strip()
        body = base64.b64decode(content).decode(errors="replace")
        results.append((status, headers, body))
    if not sep or len(results) != len(requests):
        raise ValueError("Не удалось прочитать все ответы сервера.")
    return results, logs.decode(errors="replace")

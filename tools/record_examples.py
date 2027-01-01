"""Record only the independent ./lab syntax examples and their request inputs."""
import json
from pathlib import Path
import subprocess
import sys
from checks import cases


def record(i):
    n = f"{i:02}"
    log = subprocess.check_output(["./lab", "syntax", n], text=True, timeout=60)
    data = json.loads(Path("examples/requests.json").read_text())[i-1]["syntax"]
    requests = [dict(path=req.path, host=req.host, gzip=req.gzip, tls=req.tls) for req in cases(n)]
    return dict(log=log, files={"site.conf": data["config"]}, requests=requests)


if __name__ == "__main__":
    path = Path("web/src/samples.json")
    data = [record(i) for i in range(1,16)]
    if "--check" in sys.argv:
        if data != json.loads(path.read_text()):
            raise SystemExit("Обнови записи через python3 tools/record_examples.py")
    else:
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2)+"\n")

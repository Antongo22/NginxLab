"""Integration suite. Never writes the student's work or progress."""
from pathlib import Path
import json
import re
import tempfile
import shutil
import subprocess as sp
import sys
import unittest

from progress import IDS
from example import read_example
from engine import execute
from checks import Request, cases, inspect_response


class LabTests(unittest.TestCase):
    def test_diagram_configs(self):
        """Probe the exact site.conf shown in the slide, including each switch setting."""
        configs = json.loads(Path("examples/diagram-configs.json").read_text())
        index = Path("infra/site/index.html").read_text()
        css = Path("infra/site/assets/app.css").read_text()
        routes = read_example("03")["routes"]
        for code, scenario in zip(configs["3"], routes, strict=True):
            self.assertEqual(code, Path(scenario["folder"], "03", "site.conf").read_text().rstrip())
        probes = {
            1: [[Request("/ping", body="pong"), Request("/ping?x=1", body="pong"),
                 Request("/ping/next", status)] for status in (404, 200)],
            2: [[Request("/", body=index), Request("/assets/app.css", body=css), Request("/none.css", 404)]],
            3: [[Request(**r) for r in scenario["requests"]] for scenario in routes],
            4: [[Request("/pub/"+name, status) for name in ("plan.txt", "extra.txt")] for status in (200, 404)],
            5: [[Request("/map"+args, 301, headers={"location": re.escape("https://campus.test/plan" +
                 (args if keep else ""))}) for args in ("", "?floor=2")] for keep in (True, False)],
            6: [[Request("/assets/old.js", status, index if status == 200 else None),
                 Request("/assets/app.css", body=css), Request("/group/42", body=index)] for status in (200, 404)],
            7: [[Request("/gone", status, index), Request("/index.html", body=index)] for status in (404, 200)],
            8: [[Request("/api/"+tail, body="blue "+prefix+tail) for tail in ("rooms", "", "rooms?x=1")]
                for prefix in ("/api/", "/", "/b/")],
            9: [[Request("/echo", host=name, body=f"host={fixed or name} ip= scheme=")
                 for name in ("demo.test", "img.test")] for fixed in ("", "fixed.test")],
            10: [[Request("/list", headers={"x-node": node}) for node in series]
                 for series in (["blue", "green"]*3, ["blue"]*6, ["green"]*6)],
            11: [[Request("/index.html", headers={"cache-control": value})]
                 for value in ("max-age=120", "no-cache", "no-store")],
            12: [[Request(path, gzip=accept, headers={"content-encoding":
                  "gzip" if accept and path == "/limit.txt" else None})
                  for path in ("/limit.txt", "/small.txt") for accept in (True, False)]],
            13: [[Request("/news.txt"), Request("/news.txt", code), Request("/news.txt", pause=1.05)]
                 for code in (503, 429)],
            14: [cases("14")],
            15: [cases("15")],
        }
        self.assertEqual(set(configs), set(map(str, probes)))
        for lesson, variants in probes.items():
            for i, (config, requests) in enumerate(zip(configs[str(lesson)], variants, strict=True)):
                with self.subTest(lesson=lesson, variant=i):
                    responses, _ = execute(config.encode(), requests)
                    for req, response in zip(requests, responses, strict=True):
                        self.assertIsNone(inspect_response(req, *response))

    def test_course(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for name in ("tools", "starters", "infra", "solutions", "lessons", "examples"):
                shutil.copytree(name, root / name)
            shutil.copytree(root/"starters", root/"work")
            def cli(*args, ok=True):
                proc = sp.run([sys.executable, "tools/lab.py", *args], cwd=root,
                              stdout=sp.PIPE, stderr=sp.STDOUT, text=True)
                self.assertEqual(proc.returncode, 0 if ok else 1, proc.stdout)
                return proc.stdout
            for n in IDS:
                with self.subTest(n=n):
                    file = root/"work"/n/"site.conf"
                    shutil.copy(root/"starters"/n/file.name, file)
                    self.assertIn("Пример совпал", cli("example", n))
                    lesson = read_example(n)
                    self.assertEqual(cli("syntax", n).split("✓ Синтаксис верный\n")[-1].strip(),
                                     lesson["syntax"]["out"])
                    self.assertFalse((root/"sandbox"/n/"last.txt").exists())
                    extended = lesson["extended"]
                    if n == "14":
                        extended = extended.replace("/certs/demo.", "/tmp/lab.")
                    execute(extended.encode(), [], syntax=True)
                    cli("plan", n)
                    reason = {"10": "Проверь upstream", "14": "TLS"}.get(n, "✗ /")
                    self.assertIn(reason, cli("check", n, ok=False))
                    cli("demo", n)
                    self.assertFalse((root/".state"/"checks"/(n+".json")).exists())
                    shutil.copy(root/"solutions"/n/file.name, file)
                    self.assertIn("зачтён", cli("check", n))
                    print(n, "OK", flush=True)
            self.assertIn("15/15", cli("status"))
            # Each mutant changes only one misconception in a working solution.
            for n, before, after in [
                ("01", "= /health", "/health"),
                ("05", "$is_args$args", ""),
                ("08", "9001/;", "9001;"),
                ("09", "Host $host", "Host campus.test"),
                ("11", '3600";', '3600" always;'),
                ("12", "length 256", "length 255"),
                ("12", "length 256", "length 257"),
                ("13", "rate=1r/s", "rate=2r/s"),
                ("14", "$request_uri", "$uri"),
                ("15", "location /private/", "location = /private/"),
            ]:
                with self.subTest(n=n, change=after):
                    file = root/"work"/n/"site.conf"
                    good = file.read_text()
                    self.assertIn(before, good)
                    file.write_text(good.replace(before, after))
                    try:
                        self.assertIn("✗", cli("check", n, ok=False))
                    finally:
                        file.write_text(good)
            self.assertIn("15/15", cli("status"))
            (root/"work"/"01"/"site.conf").write_text("server { broken; }")
            self.assertIn("14/15", cli("status"))
            self.assertIn("unknown directive", cli("plan","1",ok=False))
            self.assertIn("blue /my/path?x=5", cli("run","8","-e","path=/api/my/path?x=5"))
            self.assertIn("schedule", cli("demo","3","-e","host=plan.test"))
            cli("run","14","-e","tls=1")
            cli("run","8","-e","path=/wrong;whoami",ok=False)


if __name__ == "__main__":
    unittest.main()

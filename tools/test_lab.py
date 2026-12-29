"""Integration suite. Never writes the student's work or progress."""
from pathlib import Path
import tempfile
import shutil
import subprocess as sp
import sys
import unittest

from progress import IDS
from example import read_example
from engine import execute
from checks import Request, inspect_response


class LabTests(unittest.TestCase):
    def test_host_diagram(self):
        for scenario in read_example("03")["routes"]:
            config = Path(scenario["folder"], "03", "site.conf").read_bytes()
            requests = [Request(**case) for case in scenario["requests"]]
            responses, _ = execute(config, requests)
            for req, response in zip(requests, responses, strict=True):
                with self.subTest(folder=scenario["folder"], host=req.host):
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

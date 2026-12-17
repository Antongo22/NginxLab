"""Integration suite. Never writes the student's work or progress."""
from pathlib import Path
import tempfile
import shutil
import subprocess as sp
import sys
import unittest

from progress import IDS


class LabTests(unittest.TestCase):
    def test_course(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for name in ("tools", "work", "starters", "infra", "solutions", "lessons"):
                shutil.copytree(name, root / name)
            def cli(*args, ok=True):
                proc = sp.run([sys.executable, "tools/lab.py", *args], cwd=root,
                              stdout=sp.PIPE, stderr=sp.STDOUT, text=True)
                self.assertEqual(proc.returncode, 0 if ok else 1, proc.stdout)
                return proc.stdout
            for n in IDS:
                with self.subTest(n=n):
                    file = root/"work"/n/"site.conf"
                    shutil.copy(root/"starters"/n/file.name, file)
                    cli("plan", n)
                    reason = {"10": "Проверь upstream", "14": "TLS"}.get(n, "✗ /")
                    self.assertIn(reason, cli("check", n, ok=False))
                    cli("demo", n)
                    self.assertFalse((root/".state"/"checks"/(n+".json")).exists())
                    shutil.copy(root/"solutions"/n/file.name, file)
                    self.assertIn("зачтён", cli("check", n))
                    print(n, "OK", flush=True)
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

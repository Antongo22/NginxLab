"""CLI shared by teachers, students and the browser."""
import argparse
from pathlib import Path
import re
import subprocess as sp
import sys
from checks import Request, cases, inspect_response, inspect_pool
from engine import execute
from example import example, syntax_example
from progress import IDS, passed, snapshot, record, expect


def custom(params):
    values = {}
    for pair in params:
        key, sep, val = pair.partition("=")
        expect(sep and key in ("host", "path", "gzip", "tls"), "Параметры: host, path, gzip, tls.")
        values[key] = val
    host = values.get("host", "campus.test")
    path = values.get("path", "/")
    expect(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9.-]{0,100}", host), "Введи имя сайта без порта.")
    expect(re.fullmatch(r"/[a-zA-Z0-9_.?&/%=+~-]{0,500}", path), "Путь начинается с / и не содержит пробелов.")
    for key in ("tls", "gzip"):
        expect(values.get(key, "0") in ("0", "1"), f"{key} принимает 0 или 1.")
    return Request(path, host=host, tls=values.get("tls")=="1", gzip=values.get("gzip")=="1")


def run(action, n, params):
    if action in ("example", "syntax"):
        expect(not params, "У примера свой набор запросов.")
        return example(n) if action == "example" else syntax_example(n)
    demo = action == "demo"
    check = action == "check"
    expect(not params or action in ("run", "demo"), "Параметры применяются только к run и demo.")
    files = snapshot(n)
    config = Path("solutions", n, "site.conf").read_bytes() if demo else next(iter(files.values()))
    requests = [custom(params)] if params else cases(n)
    responses, logs = execute(config, requests, action == "plan")
    if action == "plan":
        return
    results = list(zip(requests, responses))
    details = ["Эталон" if demo else "Мой файл", config.decode()]
    problems = []
    for req, (status, headers, body) in results:
        label = f"{req.label()} → {status}"
        details.extend([label, *[f"{k}: {v}" for k,v in headers.items()], "", body[:2500], ""])
        print("▶", label)
        for key in ("location", "x-node", "cache-control", "content-encoding", "vary"):
            if key in headers:
                print("  ", key, headers[key])
        if body and not body.startswith("<html>"):
            print("  ", body.strip()[:95])
        if check and (problem := inspect_response(req, status, headers, body)):
            problems.append(f"{req.path} · {req.label()} · {problem}")
    out = Path("sandbox") / n
    out.mkdir(parents=True, exist_ok=True)
    (out / "last.txt").write_text("\n".join(details) + "\nЖурналы Nginx\n" + logs)
    if check:
        if issue := inspect_pool(n, results):
            problems.append(issue)
        expect(not problems, "\n✗ ".join(problems[:3]))
        expect(files == snapshot(n), "Файл изменился. Повтори проверку.")
        record(n, files)
        print(f"✓ Урок {n} зачтён · {len(passed())}/15")
    else:
        print(f"Ответы и журналы в {out}/last.txt. Для зачёта нажми «Проверить».")


def main():
    parser = argparse.ArgumentParser(description="NginxLab · интерфейс запускается через ./lab web")
    parser.add_argument("action", choices=["run", "example", "syntax", "plan", "demo", "check", "status"])
    parser.add_argument("lesson", nargs="?", type=int, choices=range(1,16))
    parser.add_argument("-e", action="append", default=[], metavar="имя=значение")
    args = parser.parse_args()
    if args.action == "status":
        done = passed()
        for n in IDS:
            print("✓" if n in done else "·", Path(f"lessons/{n}.md").read_text().splitlines()[0][2:])
        print(f"Пройдено {len(done)}/15")
        return
    if not args.lesson:
        parser.error("Укажи номер урока от 1 до 15.")
    try:
        run(args.action, f"{args.lesson:02}", args.e)
    except (OSError, ValueError, sp.SubprocessError) as exc:
        sys.exit(f"✗ {exc}")


if __name__ == "__main__":
    main()

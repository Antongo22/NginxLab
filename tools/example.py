"""Execute the lesson's independent example without opening work or writing progress."""
from pathlib import Path
import json
import re

from checks import Request, inspect_response
from engine import execute


def read_example(n):
    return json.loads(Path("examples/requests.json").read_text())[int(n)-1]


def example(n):
    data = read_example(n)
    requests = []
    for path, status, body, reason, *rest in data["cases"]:
        options, fields = (rest + [{}, {}])[:2]
        requests.append(Request(path, status, body or None, fields, **options))
    print(data["config"])
    responses, _ = execute(data["config"].encode(), requests)
    for row, req, response in zip(data["cases"], requests, responses, strict=True):
        status, headers, body = response
        protocol = "https" if req.tls else "http"
        port = 8443 if req.tls else 8080
        print(f"GET {protocol}://{req.host}:{port}{req.path}    {status}")
        for key in req.headers:
            print(key, headers.get(key, "поле отсутствует"))
        if body and status == 200:
            print(body[:90])
        issue = inspect_response(req, *response)
        if issue:
            raise ValueError(f"{req.label()} · {issue}")
        print(row[3])
    print("✓ Пример совпал с разбором. Прогресс не изменился.")


def syntax_example(n):
    """Show only the response fields discussed in the syntax tab."""
    data = read_example(n)["syntax"]
    requests = [Request(**case) for case in data["cases"]]
    # Header values in the teaching material are literal strings.
    for req in requests:
        req.headers = {k: re.escape(v) if v is not None else None for k, v in req.headers.items()}
    print(data["config"])
    responses, _ = execute(data["config"].encode(), requests)
    for case, req, response in zip(data["cases"], requests, responses, strict=True):
        status, headers, body = response
        fields = ["GET " + case.get("host", "") + req.path, str(status)]
        if req.body is not None:
            fields.append(body.rstrip("\r\n"))
        for key in req.headers:
            fields.append(f"{key}: {headers[key]}" if key in headers else "без " + key)
        print("  ".join(fields))
        if issue := inspect_response(req, *response):
            raise ValueError(f"{req.label()} · {issue}")

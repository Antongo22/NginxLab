"""Execute the lesson's independent example without opening work or writing progress."""
from pathlib import Path
import json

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

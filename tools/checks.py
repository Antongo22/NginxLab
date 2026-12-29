"""HTTP contracts for the exercises. Responses come from a fresh nginx process."""
from dataclasses import dataclass, field
from pathlib import Path
import re


@dataclass
class Request:
    path: str
    status: int = 200
    body: str | None = None
    headers: dict = field(default_factory=dict)
    host: str = "campus.test"
    gzip: bool = False
    tls: bool = False
    pause: float = 0

    def label(self):
        return ("HTTPS" if self.tls else "HTTP") + " " + self.host + self.path + (
            " [gzip]" if self.gzip else "")


def cases(n):
    def asset(name):
        return Path("infra", name).read_text()

    index = asset("site/index.html")
    css = asset("site/assets/app.css")
    news = asset("site/news.txt")
    api = "/rooms?day=mon"
    missing = Request("/absent", 404)
    common = [Request("/", body=index), Request("/assets/app.css", body=css,
              headers={"content-type": r"text/css(?:;.*)?"})]
    echo = "host=campus.test ip=127.0.0.1 scheme=http"
    return {
        "01": [Request("/health", 200, "ok"), Request("/health/detail", 404), Request("/health/", 404), Request("/health?probe=1", 200, "ok"), missing],
        "02": common + [missing],
        "03": [Request("/", body="schedule", host="plan.test"),
               Request("/", body="campus"), Request("/", 404, host="other.test"), Request("/", 404, host="old.test")],
        "04": [Request("/docs/"+p, body=asset("files/"+p)) for p in ("plan.txt", "extra.txt")]
              + [Request("/docs/missing.txt", 404), Request("/files/plan.txt", 404)],
        "05": [Request("/old"+q, 301, headers={"location": re.escape("https://campus.test/new"+q)})
               for q in ("?day=mon&room=305", "", "?tag=web&v=2")] + [Request("/old/sub", 404), Request("/new", body="schedule")],
        "06": common + [Request("/group/42", body=index), Request("/assets/lost.js", 404)],
        "07": [Request("/gone", 404, "Campus: page missing"), Request("/absent", 404, "Campus: page missing"), common[0]],
        "08": [Request("/api"+p, body="blue "+p, headers={"x-node": "blue"})
               for p in (api, "/groups/42", "/")] + [Request("/rooms", 404)],
        "09": [Request("/echo", body=echo), Request("/echo", body=echo.replace("campus", "demo"), host="demo.test"), Request("/echo", body=echo.replace("campus", "plan"), host="plan.test"), missing],
        "10": [Request(api) for _ in range(6)] + [Request("/groups/42")],
        "11": [Request("/assets/app.css", body=css, headers={"cache-control": r"(?:public, *)?max-age=3600"}),
               Request("/", body=index, headers={"cache-control": "no-store"}),
               Request("/assets/lost.js", 404, headers={"cache-control": None})],
        "12": [Request("/news.txt", body=news, gzip=True, headers={"content-encoding":"gzip","vary":".*Accept-Encoding.*"}),
               Request("/news.txt", body=news, headers={"content-encoding":None}),
               Request("/", body=index, gzip=True, headers={"content-encoding":None}),
               Request("/small.txt", body=asset("site/small.txt"), gzip=True, headers={"content-encoding":None}),
               Request("/limit.txt", body=asset("site/limit.txt"), gzip=True,
                       headers={"content-encoding":"gzip","vary":".*Accept-Encoding.*"})],
        "13": [Request("/news.txt", 200, news), Request("/news.txt", 429),
               Request("/", body=index), Request("/news.txt", 429, pause=0.60),
               Request("/news.txt", 200, news, pause=1.05)],
        "14": [Request("/rooms?day=mon", 308, headers={"location":r"https://campus\.test:8443/rooms\?day=mon"}),
               Request("/", 308, headers={"location":r"https://campus\.test:8443/"}),
               Request("/", body=index, tls=True), Request("/assets/app.css", body=css, tls=True),
               Request("/missing", 404, tls=True)],
        "15": [Request("/health", body="ok"), *common, Request("/assets/missing.js", 404),
               Request("/groups/42", body=index), Request("/private/notes", 403),
               Request("/private/", 403)] + [Request("/api"+api) for _ in range(6)] +
              [Request("/api/groups/42")]
    }[n]


def inspect_response(req, status, headers, body):
    if status != req.status:
        return f"Ожидался HTTP {req.status}, получен {status}. Проверь выбор server и location."
    if req.body is not None and body.rstrip("\r\n") != req.body.rstrip("\r\n"):
        return f"Ожидалось тело {req.body[:85]!r}, получено {body[:85]!r}."
    for name, pattern in req.headers.items():
        value = headers.get(name)
        if (value is not None if pattern is None else not re.fullmatch(pattern, value or "", re.I)):
            actual = f"получено «{value}»" if value is not None else "поле отсутствует"
            wanted = {"vary":"упоминание Accept-Encoding", "content-type":"тип text/css",
                      "cache-control":"срок в 3600 секунд" if pattern and "3600" in pattern else "no-store"}
            target = "поле должно отсутствовать" if pattern is None else "ожидается " + wanted.get(name, pattern.replace(chr(92), ""))
            return f"Заголовок {name}. Сейчас {actual}, {target}."
    return None


def inspect_pool(n, results):
    if n not in ("10", "15"):
        return
    nodes = []
    for req, (_, headers, body) in results[-7:]:
        node = headers.get("x-node")
        path = req.path.removeprefix("/api")
        if node not in ("blue", "green") or body.strip() != f"{node} {path}":
            return f"Запрос {req.path} должен дойти до blue или green с путём {path}. Проверь proxy_pass."
        nodes.append(node)
    if nodes[:6].count("blue") != 3 or any(a == b for a,b in zip(nodes, nodes[1:])):
        return "При равных весах каждое следующее обращение должно попадать на другой узел. Проверь upstream."

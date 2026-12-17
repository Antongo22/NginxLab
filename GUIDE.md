# Справочник NginxLab

Держи под рукой во время практики.

## От запроса до ответа

Для `http://campus.test:8080/docs/plan.txt?day=mon` клиент устанавливает соединение на порту 8080. Nginx выбирает сервер по адресу, порту и имени, затем ищет правило для пути. Если точного совпадения нет, в наших заданиях побеждает самый длинный подходящий префикс. Регулярные выражения в упражнениях не используются.

| Что видит Nginx | Значение в начале запроса |
|---|---|
| `$scheme` | `http` |
| `$host` | `campus.test` |
| `$request_uri` | `/docs/plan.txt?day=mon` |
| `$uri` | `/docs/plan.txt` |
| `$is_args` | `?` при наличии параметров |
| `$args` | `day=mon` |
| `$remote_addr` | `127.0.0.1` в стенде |

## Куда вставлять строки

В файле [infra/nginx.conf](https://github.com/Antongo22/NginxLab/blob/main/infra/nginx.conf) есть блок `http`. Он включает учебные обработчики и твою конфигурацию. Открывать второй `http` в редакторе не нужно.

```nginx
# Группа объявлена рядом с сервером
upstream example {
    server 127.0.0.1:9001;
}

server {
    listen 8080;
    server_name campus.test;
    root /tmp/site;

    location = /ping {
        return 200 "pong";
    }

    location /v1/ {
        proxy_pass http://example/;
    }
}
```

Запрос `/v1/maps` попадёт к обработчику как `/maps`. Без последнего слеша в proxy_pass он сохранил бы исходный путь `/v1/maps` в этом примере.

## Что уже лежит в контейнере

| Адрес или путь | Содержимое |
|---|---|
| /tmp/site/index.html | Стартовая страница Campus 305 |
| /tmp/site/assets/app.css | Таблица стилей |
| /tmp/site/lost.html | Сообщение для потерянной страницы |
| /tmp/site/news.txt | Длинная лента для сжатия и лимитов |
| /tmp/files/plan.txt и extra.txt | Два документа |
| 127.0.0.1:9001 | Узел blue возвращает имя и URI. Для /echo показывает заголовки |
| 127.0.0.1:9002 | Узел green возвращает имя и URI |
| /tmp/lab.crt и /tmp/lab.key | Временные файлы для HTTPS в упражнении 14 |

## Как читать конфигурацию

| Директива | Что проверить |
|---|---|
| `root` | К каталогу добавится весь путь запроса |
| `alias` | Совпавший префикс заменится заданным путём |
| `index` | Стартовый файл для пути к каталогу со слешем |
| `try_files` | Последний аргумент задаёт действие при промахе |
| `error_page` | Внутренний переход сохраняет код, если его не меняли явно |
| `proxy_set_header` | Заголовок уходит внутреннему серверу |
| `add_header` | Заголовок получает клиент |
| `deny all` | Запрет доступа в выбранном контексте |
| `limit_req_zone` | Объявление общей зоны в http |
| `limit_req` | Применение ограничения в нужном месте |

## Как исследовать сбой

1. Выбери **… → Синтаксис · nginx -t**. Если видишь `/tmp/site.conf:5`, проверь пятую строку редактора и конец четвёртой. Для неизвестной директивы сверь написание, для `not allowed here` проверь вложенность.
2. Выбери **… → Свой запрос**. Введи по одному параметру на строке, нажми **Применить**, затем **Запустить**.

```text
path=/api/rooms?day=mon
host=campus.test
```

3. Во вкладке **Ответы** найди статус, заголовки и тело. Ниже записаны журналы. У прокси сравни два пути. Если есть 502, проверь имя и порт целевого узла. При 403 проверь доступ, при 404 сравни путь и файл.
4. Для возврата к обычному запуску очисти поле параметров. **Проверить** всегда использует все запросы задания. Запуск примера из подсказки обновляет журнал, сохраняя твой файл.

## Документация Nginx

[Обработка запроса](https://nginx.org/ru/docs/http/request_processing.html) · [Основные директивы](https://nginx.org/ru/docs/http/ngx_http_core_module.html) · [Прокси](https://nginx.org/ru/docs/http/ngx_http_proxy_module.html) · [Группы серверов](https://nginx.org/ru/docs/http/ngx_http_upstream_module.html) · [Заголовки](https://nginx.org/ru/docs/http/ngx_http_headers_module.html) · [Сжатие](https://nginx.org/ru/docs/http/ngx_http_gzip_module.html) · [Частота запросов](https://nginx.org/ru/docs/http/ngx_http_limit_req_module.html) · [TLS](https://nginx.org/ru/docs/http/ngx_http_ssl_module.html) · [Перезагрузка конфигурации](https://nginx.org/ru/docs/control.html) · [Доступ](https://nginx.org/ru/docs/http/ngx_http_access_module.html) · [Cache-Control](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN sed -i 's|http://deb.debian.org|https://mirrors.tencentyun.com|g' /etc/apt/sources.list.d/debian.sources \
    && apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 app \
    && useradd --uid 10001 --gid app --no-create-home app

WORKDIR /app

COPY --chown=app:app server.py auth.py content.py creations_store.py ip_description.py voice_bridge.py admin.py ./
COPY --chown=app:app *.html ./
COPY --chown=app:app assets ./assets
COPY --chown=app:app holographic ./holographic

RUN mkdir -p /app/data/objects /app/runtime/holographic \
    && chown -R app:app /app/data /app/runtime

USER app

EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8787/api/content/config', timeout=3).read()" || exit 1

CMD ["python3", "server.py", "--bind", "0.0.0.0", "--port", "8787"]

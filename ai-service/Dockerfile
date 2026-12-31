FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system repopilot \
    && useradd --system --gid repopilot --create-home repopilot

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=repopilot:repopilot . .
RUN mkdir -p /app/data/vector_stores /app/data/cache && chown -R repopilot:repopilot /app/data

USER repopilot

EXPOSE 8000

ENV PYTHONUNBUFFERED=1
ENV ENVIRONMENT=production

# Single Uvicorn worker per container keeps Prometheus metrics accurate without multiprocess dir setup;
# scale horizontally with container replicas instead.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]

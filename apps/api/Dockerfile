# Build from the repository root: docker build -f apps/api/Dockerfile .
FROM python:3.11-slim
WORKDIR /app
COPY apps/api/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY packages ./packages
COPY services ./services
COPY data/processed/schemes.json ./data/processed/schemes.json
COPY data/evaluation/benchmark_scenarios.json ./data/evaluation/benchmark_scenarios.json
COPY apps/api/main.py ./apps/api/main.py
ENV HOST=0.0.0.0 PORT=8080 PYTHONDONTWRITEBYTECODE=1
USER nobody
EXPOSE 8080
CMD ["python", "apps/api/main.py"]

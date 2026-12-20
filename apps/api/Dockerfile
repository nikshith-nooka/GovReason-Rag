# Build from the repository root: docker build -f apps/api/Dockerfile .
# The same file is the Hugging Face Space's Dockerfile (scripts/deploy_space.py copies the same layout).
FROM python:3.11-slim
WORKDIR /app
COPY apps/api/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY packages ./packages
COPY services ./services
COPY data/processed/schemes.json ./data/processed/schemes.json
COPY apps/api/main.py ./apps/api/main.py
# Deployed settings: rules + BM25, no LLM, browsers allowed only from the owner's site.
ENV HOST=0.0.0.0 PORT=8080 PYTHONDONTWRITEBYTECODE=1 \
    LLM_PROVIDER=deterministic DENSE_RETRIEVAL=off \
    CORS_ORIGINS=https://govreason.nikshith.cv
USER nobody
EXPOSE 8080
CMD ["python", "apps/api/main.py"]

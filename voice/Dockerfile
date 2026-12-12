FROM python:3.12.12-slim-bookworm
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --only-binary=:all: -r requirements.txt
COPY worker.py room.py ./
USER 65534:65534
ENV PYTHONDONTWRITEBYTECODE=1 HF_HUB_OFFLINE=1 VOICE_BIND=0.0.0.0
CMD ["python","worker.py"]

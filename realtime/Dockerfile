FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 libsndfile1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY *.lock ./
RUN pip install --no-cache-dir --no-deps -r asr.lock && python -m venv /tts && \
    /tts/bin/pip install --no-cache-dir --no-deps --extra-index-url https://download.pytorch.org/whl/cpu -r tts.lock
# Use the runtime's default bounded spin before sleep, as in the CPU lab.
ENV HF_HOME=/models/hf HF_HUB_OFFLINE=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 LOGURU_LEVEL=WARNING PYTHONDONTWRITEBYTECODE=1
COPY *.py ./
USER 65534:65534
CMD ["python","-u","live.py"]

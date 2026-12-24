FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv/kitchenmum
RUN apt-get update \
    && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-deu \
    && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir azure-identity==1.25.3 fastapi==0.164.0 firebase-admin==7.1.0 email-validator==2.3.0 'uvicorn[standard]==0.54.0' 'psycopg[binary,pool]==3.3.9' google-auth==2.62.2 httpx==0.28.1 requests==2.32.5 pydantic==2.13.4 stripe==17.1.0 pillow==13.0.0
COPY main.py ./main.py
COPY kitchenmum ./kitchenmum
USER 10001:10001
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "127.0.0.1"]

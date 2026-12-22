FROM python:3.13-slim
WORKDIR /app
COPY pyproject.toml ./
RUN python -c "import tomllib; print('\n'.join(tomllib.load(open('pyproject.toml','rb'))['project']['dependencies']))" > deps.txt \
  && pip install --no-cache-dir -r deps.txt
COPY servidor.py ./
USER nobody
CMD ["uvicorn", "servidor:app", "--host", "0.0.0.0", "--port", "8180"]

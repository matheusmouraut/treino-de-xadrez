from fastapi import FastAPI

app = FastAPI(title="Serviço Maia")


@app.get("/saude")
def saude() -> dict[str, str]:
    return {"situacao": "ok"}

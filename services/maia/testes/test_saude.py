from fastapi.testclient import TestClient

from servidor import app


def test_responde_que_esta_no_ar():
    resposta = TestClient(app).get("/saude")
    assert resposta.status_code == 200
    assert resposta.json() == {"situacao": "ok"}

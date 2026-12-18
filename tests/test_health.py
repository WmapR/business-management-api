
import pytest


@pytest.mark.integration
def test_root(client):
    response = client.get("/")

    assert response.status_code == 200


@pytest.mark.integration
def test_health(client):
    response = client.get("/health")

    assert response.status_code == 200


@pytest.mark.integration
def test_database_health(client):
    response = client.get("/health/database")

    assert response.status_code == 200


@pytest.mark.integration
def test_openapi(client):
    response = client.get("/openapi.json")

    assert response.status_code == 200
    assert "paths" in response.json()


@pytest.mark.integration
def test_swagger_documentation(client):
    response = client.get("/docs")

    assert response.status_code == 200

import pytest
from fastapi.testclient import TestClient
from backend.app import app

client = TestClient(app)


def test_health_without_header():
    """Request without x-vercerta-proxy should be rejected."""
    response = client.get("/api/health")
    assert response.status_code == 401
    assert "Unauthorized" in response.json()["detail"]


def test_health_with_valid_header():
    """Request with valid x-vercerta-proxy should return healthy."""
    response = client.get("/api/health", headers={"x-vercerta-proxy": "test-proxy-secret"})
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"


def test_health_with_invalid_header():
    """Request with invalid x-vercerta-proxy should be rejected."""
    response = client.get("/api/health", headers={"x-vercerta-proxy": "wrong-secret"})
    assert response.status_code == 401
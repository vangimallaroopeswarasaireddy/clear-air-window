"""Contract, auth, validation, CORS, and error-envelope tests for /v1 API."""

from __future__ import annotations

from collections.abc import Iterator
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from backend.api import deps
from backend.api.main import create_app


@pytest.fixture()
def api_context(monkeypatch: pytest.MonkeyPatch) -> Iterator[tuple[TestClient, deps.InMemoryGroundStore]]:
    """Build an isolated FastAPI TestClient backed by a fresh InMemoryGroundStore."""
    monkeypatch.setenv("USE_INMEMORY_REPO", "true")
    monkeypatch.setenv("AWS_REGION", "ap-southeast-2")
    monkeypatch.setenv("ALLOWED_ORIGINS", "http://localhost:5173")
    monkeypatch.setenv("ADMIN_API_KEY", "test-admin-secret-value")
    deps._fetch_ssm_parameter.cache_clear()

    store = deps.InMemoryGroundStore()
    application = create_app()
    application.dependency_overrides[deps.get_repository] = lambda: store

    with TestClient(application, raise_server_exceptions=False) as client:
        yield client, store

    deps._fetch_ssm_parameter.cache_clear()


def _create_sample_ground(
    client: TestClient,
    ground_id: str,
    name: str,
    city: str,
    lat: float,
    lon: float,
) -> None:
    response = client.post(
        "/v1/grounds",
        headers={"X-Admin-Key": "test-admin-secret-value"},
        json={
            "groundId": ground_id,
            "name": name,
            "city": city,
            "lat": lat,
            "lon": lon,
            "surface": "turf",
            "maxRadiusKm": 25.0,
        },
    )
    assert response.status_code == 201


def test_health_and_request_id(api_context: tuple[TestClient, deps.InMemoryGroundStore]) -> None:
    client, _ = api_context

    resp = client.get("/v1/health", headers={"X-Request-Id": "req-smoke-001"})
    assert resp.status_code == 200
    assert resp.headers["X-Request-Id"] == "req-smoke-001"
    body = resp.json()
    assert body["status"] == "ok"
    assert body["region"] == "ap-southeast-2"
    assert body["storageBackend"] == "inmemory"
    assert body["dynamodbReachable"] is False

    resp_auto = client.get("/v1/health")
    assert resp_auto.status_code == 200
    assert resp_auto.headers["X-Request-Id"]


def test_admin_auth_enforcement(
    api_context: tuple[TestClient, deps.InMemoryGroundStore],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, _ = api_context
    payload = {
        "name": "M. A. Chidambaram Practice Net",
        "city": "Chennai",
        "lat": 13.0628,
        "lon": 80.2793,
    }

    missing = client.post("/v1/grounds", json=payload)
    assert missing.status_code == 401
    assert missing.json()["error"]["code"] == "ADMIN_KEY_MISSING"
    assert missing.json()["error"]["requestId"] == missing.headers["X-Request-Id"]

    wrong = client.post(
        "/v1/grounds",
        headers={"X-Admin-Key": "wrong-secret"},
        json=payload,
    )
    assert wrong.status_code == 403
    assert wrong.json()["error"]["code"] == "ADMIN_KEY_INVALID"

    admin_get_missing = client.get("/v1/admin/ingestion-status")
    assert admin_get_missing.status_code == 401

    admin_get_wrong = client.get(
        "/v1/admin/ingestion-status",
        headers={"X-Admin-Key": "wrong-secret"},
    )
    assert admin_get_wrong.status_code == 403

    monkeypatch.delenv("ADMIN_API_KEY", raising=False)
    monkeypatch.setenv("ADMIN_API_KEY_PARAM", "")
    unconfigured = client.get(
        "/v1/admin/ingestion-status",
        headers={"X-Admin-Key": "any-value"},
    )
    assert unconfigured.status_code == 503
    assert unconfigured.json()["error"]["code"] == "ADMIN_AUTH_UNAVAILABLE"


def test_ground_crud_and_soft_delete(
    api_context: tuple[TestClient, deps.InMemoryGroundStore],
) -> None:
    client, _ = api_context
    headers = {"X-Admin-Key": "test-admin-secret-value"}

    create_resp = client.post(
        "/v1/grounds",
        headers=headers,
        json={
            "groundId": "chepauk-chennai",
            "name": "Chepauk Practice Ground",
            "city": "Chennai",
            "lat": 13.0628,
            "lon": 80.2793,
            "surface": "turf",
            "maxRadiusKm": 20.0,
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()["ground"]
    assert created["groundId"] == "chepauk-chennai"
    assert created["active"] is True

    duplicate = client.post(
        "/v1/grounds",
        headers=headers,
        json={
            "groundId": "chepauk-chennai",
            "name": "Chepauk Practice Ground",
            "city": "Chennai",
            "lat": 13.0628,
            "lon": 80.2793,
        },
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["error"]["code"] == "GROUND_ALREADY_EXISTS"

    list_chennai = client.get("/v1/grounds?city=Chennai")
    assert list_chennai.status_code == 200
    assert list_chennai.json()["count"] == 1

    list_delhi = client.get("/v1/grounds?city=Delhi-NCR")
    assert list_delhi.status_code == 200
    assert list_delhi.json()["count"] == 0

    update_resp = client.put(
        "/v1/grounds/chepauk-chennai",
        headers=headers,
        json={"maxRadiusKm": 30.0, "name": "Chepauk Main Nets"},
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["ground"]["maxRadiusKm"] == 30.0
    assert update_resp.json()["ground"]["name"] == "Chepauk Main Nets"
    assert update_resp.json()["ground"]["createdAtUtc"] == created["createdAtUtc"]

    delete_resp = client.delete("/v1/grounds/chepauk-chennai", headers=headers)
    assert delete_resp.status_code == 200
    assert delete_resp.json()["ground"]["active"] is False

    active_only = client.get("/v1/grounds")
    assert active_only.status_code == 200
    assert active_only.json()["count"] == 0

    with_inactive = client.get("/v1/grounds?includeInactive=true")
    assert with_inactive.status_code == 200
    assert with_inactive.json()["count"] == 1


def test_invalid_coordinates_and_non_finite_floats_rejected(
    api_context: tuple[TestClient, deps.InMemoryGroundStore],
) -> None:
    client, store = api_context
    headers = {"X-Admin-Key": "test-admin-secret-value", "Content-Type": "application/json"}

    bad_lat = client.post(
        "/v1/grounds",
        headers=headers,
        json={"name": "Bad Lat", "city": "Chennai", "lat": 99.0, "lon": 80.2},
    )
    assert bad_lat.status_code == 422
    assert bad_lat.json()["error"]["code"] == "VALIDATION_ERROR"

    bad_lon = client.post(
        "/v1/grounds",
        headers=headers,
        json={"name": "Bad Lon", "city": "Chennai", "lat": 13.0, "lon": -181.0},
    )
    assert bad_lon.status_code == 422
    assert bad_lon.json()["error"]["code"] == "VALIDATION_ERROR"

    nan_body = client.post(
        "/v1/grounds",
        headers=headers,
        content='{"name": "NaN Ground", "city": "Chennai", "lat": NaN, "lon": 80.2}',
    )
    assert nan_body.status_code == 422
    assert nan_body.json()["error"]["code"] == "VALIDATION_ERROR"

    inf_body = client.post(
        "/v1/grounds",
        headers=headers,
        content='{"name": "Inf Ground", "city": "Chennai", "lat": 13.0, "lon": Infinity}',
    )
    assert inf_body.status_code == 422

    extra_field = client.post(
        "/v1/grounds",
        headers=headers,
        json={
            "name": "Extra",
            "city": "Chennai",
            "lat": 13.0,
            "lon": 80.2,
            "unexpected": "nope",
        },
    )
    assert extra_field.status_code == 422
    assert store.list_grounds(include_inactive=True) == []


def test_honest_empty_and_simulation_routes(
    api_context: tuple[TestClient, deps.InMemoryGroundStore],
) -> None:
    client, _ = api_context
    _create_sample_ground(client, "chepauk-chennai", "Chepauk Ground", "Chennai", 13.0628, 80.2793)
    _create_sample_ground(client, "kotla-delhi", "Kotla Nets", "Delhi-NCR", 28.6379, 77.2432)

    stations = client.get("/v1/grounds/chepauk-chennai/stations?radiusKm=25")
    assert stations.status_code == 200
    assert stations.json()["stations"] == []

    latest = client.get(
        "/v1/grounds/chepauk-chennai/observations/latest?staleStationIds=S1,S2&ageOffsetMins=240"
    )
    assert latest.status_code == 200
    latest_data = latest.json()
    assert latest_data["estimatedPm25"] is None
    assert latest_data["confidenceBand"] == "INSUFFICIENT"
    assert latest_data["simulation"]["simulationActive"] is True
    assert latest_data["simulation"]["ageOffsetMins"] == 240
    assert latest_data["simulation"]["staleStationIds"] == ["S1", "S2"]

    history = client.get("/v1/grounds/chepauk-chennai/observations/history?hours=24")
    assert history.status_code == 200
    assert history.json()["hasRealHistory"] is False
    assert history.json()["points"] == []

    windows = client.get("/v1/grounds/chepauk-chennai/windows?hours=48&slotLengthHrs=2")
    assert windows.status_code == 200
    assert windows.json()["modelName"] == "CAMS_GLOBAL"
    assert windows.json()["hourly"] == []

    confidence = client.get("/v1/grounds/chepauk-chennai/confidence")
    assert confidence.status_code == 200
    assert confidence.json()["confidenceScore"] == 0
    assert confidence.json()["confidenceBand"] == "INSUFFICIENT"

    compare = client.get(
        "/v1/compare?groundIds=chepauk-chennai,kotla-delhi&ageOffsetMins=240"
    )
    assert compare.status_code == 200
    compare_data = compare.json()
    assert compare_data["winnerGroundId"] is None
    assert compare_data["verdict"] == "INSUFFICIENT"
    assert "safe" not in compare_data["verdictLabel"].lower()
    assert "healthy" not in compare_data["verdictLabel"].lower()
    assert compare_data["simulation"]["simulationActive"] is True

    recs = client.get("/v1/recommendations?groundIds=chepauk-chennai,kotla-delhi&durationHrs=2")
    assert recs.status_code == 200
    assert recs.json()["verdict"] == "INSUFFICIENT"

    status_resp = client.get(
        "/v1/admin/ingestion-status?limit=10",
        headers={"X-Admin-Key": "test-admin-secret-value"},
    )
    assert status_resp.status_code == 200
    assert status_resp.json()["runs"] == []


def test_query_bounds_and_not_found(
    api_context: tuple[TestClient, deps.InMemoryGroundStore],
) -> None:
    client, _ = api_context

    too_few = client.get("/v1/compare?groundIds=only-one")
    assert too_few.status_code == 422
    assert too_few.json()["error"]["code"] == "VALIDATION_ERROR"

    too_many = client.get("/v1/compare?groundIds=g1,g2,g3,g4,g5")
    assert too_many.status_code == 422

    missing_compare = client.get("/v1/compare?groundIds=missing-a,missing-b")
    assert missing_compare.status_code == 404
    assert missing_compare.json()["error"]["code"] == "GROUND_NOT_FOUND"

    missing_station = client.get("/v1/grounds/missing-ground/stations")
    assert missing_station.status_code == 404

    bad_hours = client.get("/v1/grounds/missing-ground/observations/history?hours=721")
    assert bad_hours.status_code == 422


def test_cors_origin_restriction(
    api_context: tuple[TestClient, deps.InMemoryGroundStore],
) -> None:
    client, _ = api_context

    allowed = client.options(
        "/v1/grounds",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert allowed.status_code == 200
    assert allowed.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"

    blocked = client.options(
        "/v1/grounds",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" not in {
        k.lower() for k in blocked.headers
    }


def test_ssm_cold_start_and_sanitized_500(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("ADMIN_API_KEY", raising=False)
    monkeypatch.setenv("ADMIN_API_KEY_PARAM", "/clear-air/admin-api-key")
    monkeypatch.setenv("AWS_REGION", "ap-southeast-2")
    monkeypatch.setenv("USE_INMEMORY_REPO", "true")
    deps._fetch_ssm_parameter.cache_clear()

    mock_ssm = MagicMock()
    mock_ssm.get_parameter.return_value = {
        "Parameter": {"Value": "ssm-decrypted-admin-secret"}
    }
    monkeypatch.setattr(deps.boto3, "client", lambda service, region_name: mock_ssm)

    store = deps.InMemoryGroundStore()
    application = create_app()
    application.dependency_overrides[deps.get_repository] = lambda: store

    with TestClient(application, raise_server_exceptions=False) as client:
        ok1 = client.get(
            "/v1/admin/ingestion-status",
            headers={"X-Admin-Key": "ssm-decrypted-admin-secret"},
        )
        ok2 = client.get(
            "/v1/admin/ingestion-status",
            headers={"X-Admin-Key": "ssm-decrypted-admin-secret"},
        )
        assert ok1.status_code == 200
        assert ok2.status_code == 200
        mock_ssm.get_parameter.assert_called_once_with(
            Name="/clear-air/admin-api-key",
            WithDecryption=True,
        )

    def _broken_repo() -> deps.AirQualityRepository:
        raise RuntimeError("internal-secret-connection-details")

    application.dependency_overrides[deps.get_repository] = _broken_repo
    with TestClient(application, raise_server_exceptions=False) as client:
        err = client.get("/v1/grounds")
        assert err.status_code == 500
        body = err.json()
        assert body["error"]["code"] == "INTERNAL_ERROR"
        assert "internal-secret-connection-details" not in err.text

    deps._fetch_ssm_parameter.cache_clear()


def test_mangum_http_api_v2_adapter(monkeypatch: pytest.MonkeyPatch) -> None:
    import asyncio

    from backend.api.handler import handler

    monkeypatch.setenv("USE_INMEMORY_REPO", "true")
    monkeypatch.setenv("AWS_REGION", "ap-southeast-2")
    event = {
        "version": "2.0",
        "routeKey": "$default",
        "rawPath": "/v1/health",
        "rawQueryString": "",
        "headers": {"host": "example.execute-api.ap-southeast-2.amazonaws.com"},
        "requestContext": {
            "accountId": "000000000000",
            "apiId": "test-api",
            "domainName": "example.execute-api.ap-southeast-2.amazonaws.com",
            "domainPrefix": "example",
            "http": {
                "method": "GET",
                "path": "/v1/health",
                "protocol": "HTTP/1.1",
                "sourceIp": "127.0.0.1",
                "userAgent": "pytest",
            },
            "requestId": "apigw-req-1",
            "routeKey": "$default",
            "stage": "$default",
            "time": "17/Dec/2026:10:00:00 +0000",
            "timeEpoch": 1765965600000,
        },
        "isBase64Encoded": False,
    }
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        response = handler(event, {})
    finally:
        loop.close()
        asyncio.set_event_loop(None)

    assert response["statusCode"] == 200
    lower_headers = {k.lower(): v for k, v in response["headers"].items()}
    assert "x-request-id" in lower_headers



import pytest

from pydantic import ValidationError

from app.config import Settings


pytestmark = pytest.mark.security


@pytest.fixture
def config_data():
    return {
        "database_url": (
            "postgresql+psycopg://"
            "test:test@127.0.0.1:5433/business_test_db"
        ),
        "secret_key": "a" * 64,
        "environment": "development",
        "debug": False,
        "algorithm": "HS256",
        "enable_docs": True,
        "access_token_expire_minutes": 60,
    }


def build_settings(data, **overrides):
    return Settings(
        _env_file=None,
        **{**data, **overrides},
    )


# ==========================================
# CONFIGURATION
# ==========================================

def test_valid_development_configuration(config_data):
    settings = build_settings(config_data)

    assert settings.environment == "development"
    assert settings.algorithm == "HS256"
    assert settings.docs_enabled is True


def test_valid_production_configuration(config_data):
    settings = build_settings(
        config_data,
        environment="production",
    )

    assert settings.environment == "production"
    assert settings.debug is False
    assert settings.docs_enabled is False


def test_production_debug_rejected(config_data):
    with pytest.raises(ValidationError):
        build_settings(
            config_data,
            environment="production",
            debug=True,
        )


def test_production_short_secret_rejected(config_data):
    with pytest.raises(ValidationError):
        build_settings(
            config_data,
            environment="production",
            secret_key="a" * 32,
        )


@pytest.mark.parametrize(
    "secret",
    [
        "",
        "short-secret",
        " " * 64,
        " " + "a" * 64,
        "a" * 64 + " ",
    ],
)
def test_invalid_secret_rejected(config_data, secret):
    with pytest.raises(ValidationError):
        build_settings(
            config_data,
            secret_key=secret,
        )


@pytest.mark.parametrize(
    "algorithm",
    ["none", "HS384", "RS256"],
)
def test_invalid_algorithm_rejected(
    config_data,
    algorithm,
):
    with pytest.raises(ValidationError):
        build_settings(
            config_data,
            algorithm=algorithm,
        )


@pytest.mark.parametrize(
    "minutes",
    [0, -1, 1441],
)
def test_invalid_token_expiration(
    config_data,
    minutes,
):
    with pytest.raises(ValidationError):
        build_settings(
            config_data,
            access_token_expire_minutes=minutes,
        )


@pytest.mark.parametrize(
    "minutes",
    [1, 60, 1440],
)
def test_valid_token_expiration(
    config_data,
    minutes,
):
    settings = build_settings(
        config_data,
        access_token_expire_minutes=minutes,
    )

    assert settings.access_token_expire_minutes == minutes


def test_invalid_environment(config_data):
    with pytest.raises(ValidationError):
        build_settings(
            config_data,
            environment="invalid",
        )


def test_documentation_can_be_disabled(config_data):
    settings = build_settings(
        config_data,
        enable_docs=False,
    )

    assert settings.docs_enabled is False


def test_secrets_not_exposed_in_repr(config_data):
    settings = build_settings(config_data)

    representation = repr(settings)

    assert settings.secret_key not in representation
    assert settings.database_url not in representation


# ==========================================
# HTTP SECURITY HEADERS
# ==========================================

@pytest.mark.parametrize(
    "endpoint,expected_status",
    [
        ("/", 200),
        ("/health", 200),
        ("/health/database", 200),
        ("/auth/me", 401),
        ("/nonexistent-endpoint", 404),
    ],
)
def test_security_headers(
    client,
    endpoint,
    expected_status,
):
    response = client.get(endpoint)

    assert response.status_code == expected_status

    assert (
        response.headers["X-Content-Type-Options"]
        == "nosniff"
    )

    assert (
        response.headers["X-Frame-Options"]
        == "DENY"
    )

    assert (
        response.headers["Referrer-Policy"]
        == "no-referrer"
    )

    assert (
        response.headers["Permissions-Policy"]
        == "camera=(), microphone=(), geolocation=()"
    )

    assert (
        response.headers["Cache-Control"]
        == "no-store"
    )

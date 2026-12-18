import os
from pathlib import Path

import pytest
from dotenv import dotenv_values
from sqlalchemy.engine import make_url


# ==========================================
# TEST ENVIRONMENT
# ==========================================

ROOT_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT_DIR / ".env.test"

if not ENV_FILE.exists():

    raise RuntimeError(
        "Missing .env.test configuration file"
    )


test_config = dotenv_values(ENV_FILE)

database_url = test_config.get("DATABASE_URL")

if not database_url:

    raise RuntimeError(
        "Missing test DATABASE_URL"
    )


url = make_url(database_url)


if (
    url.database != "business_test_db"
    or url.host != "127.0.0.1"
    or url.port != 5433
    or url.get_backend_name() != "postgresql"
):

    raise RuntimeError(
        "Unsafe database configuration. Tests aborted."
    )


for key, value in test_config.items():

    if value is not None:

        os.environ[key] = value


os.environ["ENVIRONMENT"] = "testing"
os.environ["DEBUG"] = "false"
os.environ["ENABLE_DOCS"] = "true"


# ==========================================
# APPLICATION IMPORTS
# ==========================================

from fastapi.testclient import TestClient
from sqlalchemy import text

from app.database import Base, engine, SessionLocal
from app.core.security import hash_password
from app.models.user import User

import app.models

from app.main import app as fastapi_app


# ==========================================
# DATABASE SAFETY
# ==========================================

if engine.url != url:

    raise RuntimeError(
        "Application engine does not match the test database."
    )


# ==========================================
# DATABASE SETUP
# ==========================================

@pytest.fixture(scope="session", autouse=True)
def setup_database():

    with engine.connect() as connection:

        database = connection.execute(
            text("SELECT current_database()")
        ).scalar_one()

        if database != "business_test_db":

            raise RuntimeError(
                "Unsafe database connection"
            )

    Base.metadata.create_all(bind=engine)

    yield

    engine.dispose()


# ==========================================
# DATABASE CLEANUP
# ==========================================

@pytest.fixture(autouse=True)
def clean_database(setup_database):

    tables = [
        "login_attempts",
        "stock_movements",
        "order_items",
        "orders",
        "products",
        "customers",
        "users",
    ]

    statement = (
        "TRUNCATE TABLE "
        + ", ".join(tables)
        + " RESTART IDENTITY CASCADE"
    )

    with engine.begin() as connection:

        connection.execute(text(statement))

    yield

    with engine.begin() as connection:

        connection.execute(text(statement))


# ==========================================
# DATABASE SESSION
# ==========================================

@pytest.fixture
def db():

    session = SessionLocal()

    try:

        yield session

    finally:

        session.close()


# ==========================================
# API TEST CLIENT
# ==========================================

@pytest.fixture
def client():

    with TestClient(fastapi_app) as test_client:

        yield test_client


# ==========================================
# REGISTRATION ADMINISTRATOR
# ==========================================

@pytest.fixture
def registration_admin(db):

    user = User(
        username="registration_admin",
        email="registration_admin@example.com",
        hashed_password=hash_password(
            "RegistrationAdmin2026!"
        ),
        role="admin",
        is_active=True,
        token_version=0,
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return user


# ==========================================
# REGISTRATION ADMIN TOKEN
# ==========================================

@pytest.fixture
def registration_admin_headers(
    client,
    registration_admin,
):

    response = client.post(
        "/auth/login",
        data={
            "username": registration_admin.username,
            "password": "RegistrationAdmin2026!",
        },
    )

    assert response.status_code == 200

    token = response.json()["access_token"]

    return {
        "Authorization": f"Bearer {token}"
    }
@pytest.fixture
def create_test_user(db):
    from app.models.user import User
    from app.core.security import hash_password

    def create_user(
        username,
        email,
        password,
        role="user",
        active=True,
    ):
        user = User(
            username=username.lower(),
            email=email.lower(),
            hashed_password=hash_password(password),
            role=role,
            is_active=active,
            token_version=0,
        )

        db.add(user)
        db.commit()
        db.refresh(user)

        return user

    return create_user
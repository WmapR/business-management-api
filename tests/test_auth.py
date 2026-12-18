import pytest
from sqlalchemy import select

from app.core.security import verify_password
from app.models.user import User


pytestmark = pytest.mark.integration


# ==========================================
# FIXTURES
# ==========================================

@pytest.fixture
def user_data():

    return {
        "username": "testuser",
        "email": "testuser@example.com",
        "password": "TestPassword2026!",
    }


@pytest.fixture
def registered_user(
    client,
    user_data,
    registration_admin_headers,
):

    response = client.post(
        "/auth/register",
        json=user_data,
        headers=registration_admin_headers,
    )

    assert response.status_code == 201

    return response.json()


@pytest.fixture
def auth_headers(
    client,
    user_data,
    registered_user,
):

    response = client.post(
        "/auth/login",
        data={
            "username": user_data["username"],
            "password": user_data["password"],
        },
    )

    assert response.status_code == 200

    token = response.json()["access_token"]

    return {
        "Authorization": f"Bearer {token}"
    }


# ==========================================
# USER REGISTRATION
# ==========================================

def test_register_user(
    client,
    user_data,
    registration_admin_headers,
):

    response = client.post(
        "/auth/register",
        json=user_data,
        headers=registration_admin_headers,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["username"] == user_data["username"]
    assert data["email"] == user_data["email"]
    assert data["role"] == "user"
    assert data["is_active"] is True
    assert "id" in data
    assert "created_at" in data


def test_password_not_exposed(
    client,
    user_data,
    registration_admin_headers,
):

    response = client.post(
        "/auth/register",
        json=user_data,
        headers=registration_admin_headers,
    )

    assert response.status_code == 201

    data = response.json()

    assert "password" not in data
    assert "hashed_password" not in data


def test_password_is_hashed(
    db,
    registered_user,
    user_data,
):

    user = db.scalar(
        select(User).where(
            User.id == registered_user["id"]
        )
    )

    assert user is not None

    assert (
        user.hashed_password
        != user_data["password"]
    )

    assert verify_password(
        user_data["password"],
        user.hashed_password,
    )


def test_duplicate_username(
    client,
    user_data,
    registered_user,
    registration_admin_headers,
):

    duplicate = {
        **user_data,
        "email": "another@example.com",
    }

    response = client.post(
        "/auth/register",
        json=duplicate,
        headers=registration_admin_headers,
    )

    assert response.status_code == 409


def test_duplicate_email(
    client,
    user_data,
    registered_user,
    registration_admin_headers,
):

    duplicate = {
        **user_data,
        "username": "anotheruser",
    }

    response = client.post(
        "/auth/register",
        json=duplicate,
        headers=registration_admin_headers,
    )

    assert response.status_code == 409


def test_invalid_email(
    client,
    user_data,
    registration_admin_headers,
):

    data = {
        **user_data,
        "email": "invalid-email",
    }

    response = client.post(
        "/auth/register",
        json=data,
        headers=registration_admin_headers,
    )

    assert response.status_code == 422


def test_short_password(
    client,
    user_data,
    registration_admin_headers,
):

    data = {
        **user_data,
        "password": "123",
    }

    response = client.post(
        "/auth/register",
        json=data,
        headers=registration_admin_headers,
    )

    assert response.status_code == 422


def test_invalid_username(
    client,
    user_data,
    registration_admin_headers,
):

    data = {
        **user_data,
        "username": "invalid user!",
    }

    response = client.post(
        "/auth/register",
        json=data,
        headers=registration_admin_headers,
    )

    assert response.status_code == 422


def test_username_normalization(
    client,
    user_data,
    registration_admin_headers,
):

    data = {
        **user_data,
        "username": "TESTUSER",
    }

    response = client.post(
        "/auth/register",
        json=data,
        headers=registration_admin_headers,
    )

    assert response.status_code == 201

    assert (
        response.json()["username"]
        == "testuser"
    )


@pytest.mark.security
def test_register_cannot_create_admin(
    client,
    user_data,
    registration_admin_headers,
):

    data = {
        **user_data,
        "role": "admin",
    }

    response = client.post(
        "/auth/register",
        json=data,
        headers=registration_admin_headers,
    )

    assert response.status_code == 201

    assert response.json()["role"] == "user"


# ==========================================
# REGISTRATION SECURITY
# ==========================================

@pytest.mark.security
def test_register_without_token(
    client,
    user_data,
    db,
):

    response = client.post(
        "/auth/register",
        json=user_data,
    )

    assert response.status_code == 401

    user = db.scalar(
        select(User).where(
            User.username == user_data["username"]
        )
    )

    assert user is None


@pytest.mark.security
def test_register_with_invalid_token(
    client,
    user_data,
):

    response = client.post(
        "/auth/register",
        json=user_data,
        headers={
            "Authorization": "Bearer invalid-token"
        },
    )

    assert response.status_code == 401


@pytest.mark.security
def test_regular_user_cannot_register_users(
    client,
    auth_headers,
    db,
):

    response = client.post(
        "/auth/register",
        json={
            "username": "unauthorized_user",
            "email": "unauthorized@example.com",
            "password": "TestPassword2026!",
        },
        headers=auth_headers,
    )

    assert response.status_code == 403

    user = db.scalar(
        select(User).where(
            User.username == "unauthorized_user"
        )
    )

    assert user is None


@pytest.mark.security
def test_inactive_admin_cannot_register_users(
    client,
    db,
    user_data,
    registration_admin,
    registration_admin_headers,
):

    registration_admin.is_active = False

    db.commit()

    response = client.post(
        "/auth/register",
        json=user_data,
        headers=registration_admin_headers,
    )

    assert response.status_code == 401


# ==========================================
# LOGIN
# ==========================================

def test_login_success(
    client,
    user_data,
    registered_user,
):

    response = client.post(
        "/auth/login",
        data={
            "username": user_data["username"],
            "password": user_data["password"],
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert "access_token" in data
    assert data["token_type"] == "bearer"

    assert len(
        data["access_token"].split(".")
    ) == 3


def test_login_wrong_password(
    client,
    user_data,
    registered_user,
):

    response = client.post(
        "/auth/login",
        data={
            "username": user_data["username"],
            "password": "WrongPassword!",
        },
    )

    assert response.status_code == 401


def test_login_unknown_user(client):

    response = client.post(
        "/auth/login",
        data={
            "username": "unknownuser",
            "password": "UnknownPassword!",
        },
    )

    assert response.status_code == 401


@pytest.mark.security
def test_inactive_user_cannot_login(
    client,
    db,
    user_data,
    registered_user,
):

    user = db.get(
        User,
        registered_user["id"],
    )

    user.is_active = False

    db.commit()

    response = client.post(
        "/auth/login",
        data={
            "username": user_data["username"],
            "password": user_data["password"],
        },
    )

    assert response.status_code == 401


# ==========================================
# AUTHENTICATED ACCESS
# ==========================================

def test_get_current_user(
    client,
    auth_headers,
    registered_user,
):

    response = client.get(
        "/auth/me",
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["id"] == registered_user["id"]

    assert (
        data["username"]
        == registered_user["username"]
    )

    assert "hashed_password" not in data


@pytest.mark.security
def test_access_without_token(client):

    response = client.get("/auth/me")

    assert response.status_code == 401


@pytest.mark.security
def test_access_with_invalid_token(client):

    response = client.get(
        "/auth/me",
        headers={
            "Authorization": "Bearer invalid-token"
        },
    )

    assert response.status_code == 401


@pytest.mark.security
def test_regular_user_cannot_list_users(
    client,
    auth_headers,
):

    response = client.get(
        "/users",
        headers=auth_headers,
    )

    assert response.status_code == 403
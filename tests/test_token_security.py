
import pytest

from app.core.security import (
    create_access_token,
    decode_access_token,
)
from app.models.user import User


PASSWORD = "TestPassword123!"
NEW_PASSWORD = "NewPassword456!"


@pytest.fixture
def user_factory(client, db, create_test_user):

    def create_user(username, role="user"):
        test_user = create_test_user(**{'username': username, 'email': f'{username}@example.com', 'password': PASSWORD})

        user_id = test_user.id

        user = db.get(User, user_id)
        user.role = role
        db.commit()

        return user_id

    return create_user


def login(client, username, password=PASSWORD):
    response = client.post(
        "/auth/login",
        data={
            "username": username,
            "password": password,
        },
    )

    assert response.status_code == 200

    return response.json()["access_token"]


def headers(token):
    return {
        "Authorization": f"Bearer {token}"
    }


def profile(client, token):
    return client.get(
        "/auth/me",
        headers=headers(token),
    )


@pytest.fixture
def regular_user(client, user_factory):
    user_id = user_factory("security_user")

    token = login(client, "security_user")

    return {
        "id": user_id,
        "username": "security_user",
        "token": token,
    }


@pytest.fixture
def admin_token(client, user_factory):
    user_factory("security_admin", "admin")

    return login(client, "security_admin")


def change_password(client, token):
    return client.put(
        "/users/me/password",
        headers=headers(token),
        json={
            "current_password": PASSWORD,
            "new_password": NEW_PASSWORD,
        },
    )


@pytest.mark.security
def test_initial_token_version(
    db, regular_user
):
    user = db.get(User, regular_user["id"])

    assert user.token_version == 0


@pytest.mark.security
def test_token_contains_version(
    regular_user
):
    payload = decode_access_token(
        regular_user["token"]
    )

    assert payload["token_version"] == 0


@pytest.mark.security
def test_valid_token(client, regular_user):
    response = profile(
        client, regular_user["token"]
    )

    assert response.status_code == 200


@pytest.mark.security
def test_password_change_invalidates_token(
    client, regular_user
):
    token = regular_user["token"]

    response = change_password(client, token)

    assert response.status_code == 200

    response = profile(client, token)

    assert response.status_code == 401


@pytest.mark.security
def test_password_change_increments_version(
    client, db, regular_user
):
    response = change_password(
        client, regular_user["token"]
    )

    assert response.status_code == 200

    db.expire_all()

    user = db.get(User, regular_user["id"])

    assert user.token_version == 1


@pytest.mark.security
def test_new_token_after_password_change(
    client, regular_user
):
    response = change_password(
        client, regular_user["token"]
    )

    assert response.status_code == 200

    token = login(
        client,
        regular_user["username"],
        NEW_PASSWORD,
    )

    payload = decode_access_token(token)

    assert payload["token_version"] == 1
    assert profile(client, token).status_code == 200


@pytest.mark.security
def test_all_previous_sessions_invalidated(
    client, regular_user
):
    first_token = regular_user["token"]

    second_token = login(
        client, regular_user["username"]
    )

    assert profile(
        client, second_token
    ).status_code == 200

    response = change_password(
        client, first_token
    )

    assert response.status_code == 200

    assert profile(
        client, first_token
    ).status_code == 401

    assert profile(
        client, second_token
    ).status_code == 401


@pytest.mark.security
def test_role_change_invalidates_token(
    client, regular_user, admin_token
):
    response = client.patch(
        f"/users/{regular_user['id']}/role",
        headers=headers(admin_token),
        json={"role": "admin"},
    )

    assert response.status_code == 200

    assert profile(
        client, regular_user["token"]
    ).status_code == 401


@pytest.mark.security
def test_new_role_requires_new_token(
    client, regular_user, admin_token
):
    response = client.patch(
        f"/users/{regular_user['id']}/role",
        headers=headers(admin_token),
        json={"role": "admin"},
    )

    assert response.status_code == 200

    token = login(
        client, regular_user["username"]
    )

    response = client.get(
        "/users",
        headers=headers(token),
    )

    assert response.status_code == 200


@pytest.mark.security
def test_deactivation_invalidates_token(
    client, regular_user, admin_token
):
    response = client.patch(
        f"/users/{regular_user['id']}/status",
        headers=headers(admin_token),
        json={"is_active": False},
    )

    assert response.status_code == 200

    assert profile(
        client, regular_user["token"]
    ).status_code == 401


@pytest.mark.security
def test_reactivation_does_not_restore_old_token(
    client, regular_user, admin_token
):
    url = f"/users/{regular_user['id']}/status"

    response = client.patch(
        url,
        headers=headers(admin_token),
        json={"is_active": False},
    )

    assert response.status_code == 200

    response = client.patch(
        url,
        headers=headers(admin_token),
        json={"is_active": True},
    )

    assert response.status_code == 200

    assert profile(
        client, regular_user["token"]
    ).status_code == 401

    token = login(
        client, regular_user["username"]
    )

    assert profile(client, token).status_code == 200


@pytest.mark.security
def test_unchanged_role_preserves_token(
    client, regular_user, admin_token
):
    response = client.patch(
        f"/users/{regular_user['id']}/role",
        headers=headers(admin_token),
        json={"role": "user"},
    )

    assert response.status_code == 200

    assert profile(
        client, regular_user["token"]
    ).status_code == 200


@pytest.mark.security
def test_unchanged_status_preserves_token(
    client, regular_user, admin_token
):
    response = client.patch(
        f"/users/{regular_user['id']}/status",
        headers=headers(admin_token),
        json={"is_active": True},
    )

    assert response.status_code == 200

    assert profile(
        client, regular_user["token"]
    ).status_code == 200


@pytest.mark.security
def test_incorrect_password_preserves_token(
    client, regular_user
):
    token = regular_user["token"]

    response = client.put(
        "/users/me/password",
        headers=headers(token),
        json={
            "current_password": "WrongPassword!",
            "new_password": NEW_PASSWORD,
        },
    )

    assert response.status_code == 400

    assert profile(client, token).status_code == 200


@pytest.mark.security
@pytest.mark.parametrize(
    "version",
    [-1, 999, "0", True, None],
)
def test_invalid_token_version(
    client, regular_user, version
):
    token = create_access_token(
        user_id=regular_user["id"],
        token_version=version,
    )

    assert profile(client, token).status_code == 401


@pytest.mark.security
def test_token_version_not_exposed(
    client, regular_user
):
    response = profile(
        client, regular_user["token"]
    )

    assert response.status_code == 200

    assert "token_version" not in response.json()
    assert "hashed_password" not in response.json()

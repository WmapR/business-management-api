
import pytest

from app.models.user import User
from app.core.security import verify_password


pytestmark = pytest.mark.integration

DEFAULT_PASSWORD = "TestPassword2026!"
NEW_PASSWORD = "NewSecurePassword2026!"


# ==================================================
# FIXTURES
# ==================================================


@pytest.fixture
def user_factory(client, db, create_test_user):
    def create_user(
        role="user",
        suffix="main",
        active=True,
    ):
        username = f"management_{role}_{suffix}"

        data = {
            "username": username,
            "email": f"{username}@example.com",
            "password": DEFAULT_PASSWORD,
        }

        test_user = create_test_user(**data)

        user_id = test_user.id

        user = db.get(User, user_id)
        user.role = role
        user.is_active = active

        db.commit()

        headers = {}

        if active:
            login = client.post(
                "/auth/login",
                data={
                    "username": username,
                    "password": DEFAULT_PASSWORD,
                },
            )

            assert login.status_code == 200

            headers = {
                "Authorization": (
                    f"Bearer {login.json()['access_token']}"
                )
            }

        return {
            "id": user_id,
            "username": username,
            "email": data["email"],
            "headers": headers,
        }

    return create_user


@pytest.fixture
def admin(user_factory):
    return user_factory("admin")


@pytest.fixture
def admin_headers(admin):
    return admin["headers"]


@pytest.fixture
def regular_user(user_factory):
    return user_factory("user")


@pytest.fixture
def auth_headers(regular_user):
    return regular_user["headers"]


def get_db_user(db, user_id):
    db.expire_all()

    user = db.get(User, user_id)

    assert user is not None

    return user


# ==================================================
# USER LIST
# ==================================================


def test_list_users(
    client,
    admin_headers,
    regular_user,
):
    response = client.get(
        "/users",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 2
    assert len(data["items"]) == 2

    assert data["offset"] == 0
    assert data["limit"] == 20


def test_list_users_includes_inactive(
    client,
    admin_headers,
    user_factory,
):
    inactive = user_factory(
        "user",
        "inactive",
        active=False,
    )

    response = client.get(
        "/users",
        headers=admin_headers,
    )

    assert response.status_code == 200

    users = response.json()["items"]

    user = next(
        item for item in users
        if item["id"] == inactive["id"]
    )

    assert user["is_active"] is False


def test_list_users_pagination(
    client,
    admin_headers,
    user_factory,
):
    ids = []

    for index in range(5):
        user = user_factory(
            "user",
            str(index),
        )

        ids.append(user["id"])

    response = client.get(
        "/users",
        params={
            "offset": 1,
            "limit": 2,
        },
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 6
    assert data["offset"] == 1
    assert data["limit"] == 2

    assert [
        item["id"]
        for item in data["items"]
    ] == [ids[3], ids[2]]


def test_search_users_by_username(
    client,
    admin_headers,
    user_factory,
):
    target = user_factory(
        "user",
        "warehouse",
    )

    user_factory("user", "sales")

    response = client.get(
        "/users",
        params={"search": "WAREHOUSE"},
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1
    assert data["items"][0]["id"] == target["id"]


def test_search_users_by_email(
    client,
    admin_headers,
    regular_user,
):
    response = client.get(
        "/users",
        params={
            "search": regular_user["email"],
        },
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1

    assert (
        data["items"][0]["id"]
        == regular_user["id"]
    )


def test_search_users_no_results(
    client,
    admin_headers,
):
    response = client.get(
        "/users",
        params={
            "search": "nonexistent-user-999",
        },
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


@pytest.mark.parametrize(
    "params",
    [
        {"offset": -1},
        {"limit": 0},
        {"limit": 101},
    ],
)
def test_invalid_users_pagination(
    client,
    admin_headers,
    params,
):
    response = client.get(
        "/users",
        params=params,
        headers=admin_headers,
    )

    assert response.status_code == 422


# ==================================================
# GET USER
# ==================================================


def test_get_user_by_id(
    client,
    admin_headers,
    regular_user,
):
    response = client.get(
        f"/users/{regular_user['id']}",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["id"] == regular_user["id"]
    assert data["username"] == regular_user["username"]
    assert data["email"] == regular_user["email"]
    assert data["role"] == "user"
    assert data["is_active"] is True


def test_get_user_not_found(
    client,
    admin_headers,
):
    response = client.get(
        "/users/999999",
        headers=admin_headers,
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "User not found"


@pytest.mark.security
def test_user_password_not_exposed(
    client,
    admin_headers,
    regular_user,
):
    response = client.get(
        f"/users/{regular_user['id']}",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert "password" not in data
    assert "hashed_password" not in data

    response = client.get(
        "/users",
        headers=admin_headers,
    )

    assert response.status_code == 200

    for user in response.json()["items"]:
        assert "password" not in user
        assert "hashed_password" not in user


# ==================================================
# ROLE MANAGEMENT
# ==================================================


def test_promote_user_to_admin(
    client,
    db,
    admin_headers,
    regular_user,
):
    response = client.patch(
        f"/users/{regular_user['id']}/role",
        json={"role": "admin"},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["role"] == "admin"

    user = get_db_user(
        db,
        regular_user["id"],
    )

    assert user.role == "admin"


def test_demote_admin_to_user(
    client,
    db,
    admin_headers,
    user_factory,
):
    second_admin = user_factory(
        "admin",
        "second",
    )

    response = client.patch(
        f"/users/{second_admin['id']}/role",
        json={"role": "user"},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["role"] == "user"

    user = get_db_user(
        db,
        second_admin["id"],
    )

    assert user.role == "user"


@pytest.mark.security
def test_cannot_demote_last_admin(
    client,
    db,
    admin,
):
    response = client.patch(
        f"/users/{admin['id']}/role",
        json={"role": "user"},
        headers=admin["headers"],
    )

    assert response.status_code == 409

    assert (
        response.json()["detail"]
        == "Cannot remove the last active administrator"
    )

    user = get_db_user(db, admin["id"])

    assert user.role == "admin"
    assert user.is_active is True


def test_invalid_user_role(
    client,
    admin_headers,
    regular_user,
):
    response = client.patch(
        f"/users/{regular_user['id']}/role",
        json={"role": "superadmin"},
        headers=admin_headers,
    )

    assert response.status_code == 422


def test_update_role_user_not_found(
    client,
    admin_headers,
):
    response = client.patch(
        "/users/999999/role",
        json={"role": "admin"},
        headers=admin_headers,
    )

    assert response.status_code == 404


# ==================================================
# STATUS MANAGEMENT
# ==================================================


def test_deactivate_user(
    client,
    db,
    admin_headers,
    regular_user,
):
    response = client.patch(
        f"/users/{regular_user['id']}/status",
        json={"is_active": False},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["is_active"] is False

    user = get_db_user(
        db,
        regular_user["id"],
    )

    assert user.is_active is False


def test_reactivate_user(
    client,
    db,
    admin_headers,
    user_factory,
):
    inactive = user_factory(
        "user",
        "inactive",
        active=False,
    )

    response = client.patch(
        f"/users/{inactive['id']}/status",
        json={"is_active": True},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["is_active"] is True

    user = get_db_user(
        db,
        inactive["id"],
    )

    assert user.is_active is True

    login = client.post(
        "/auth/login",
        data={
            "username": inactive["username"],
            "password": DEFAULT_PASSWORD,
        },
    )

    assert login.status_code == 200


@pytest.mark.security
def test_cannot_deactivate_last_admin(
    client,
    db,
    admin,
):
    response = client.patch(
        f"/users/{admin['id']}/status",
        json={"is_active": False},
        headers=admin["headers"],
    )

    assert response.status_code == 409

    assert (
        response.json()["detail"]
        == "Cannot deactivate the last active administrator"
    )

    user = get_db_user(db, admin["id"])

    assert user.is_active is True
    assert user.role == "admin"


def test_deactivate_second_admin(
    client,
    db,
    admin_headers,
    user_factory,
):
    second_admin = user_factory(
        "admin",
        "second",
    )

    response = client.patch(
        f"/users/{second_admin['id']}/status",
        json={"is_active": False},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["is_active"] is False

    user = get_db_user(
        db,
        second_admin["id"],
    )

    assert user.is_active is False


def test_update_status_user_not_found(
    client,
    admin_headers,
):
    response = client.patch(
        "/users/999999/status",
        json={"is_active": False},
        headers=admin_headers,
    )

    assert response.status_code == 404


@pytest.mark.security
def test_inactive_user_cannot_login(
    client,
    admin_headers,
    regular_user,
):
    response = client.patch(
        f"/users/{regular_user['id']}/status",
        json={"is_active": False},
        headers=admin_headers,
    )

    assert response.status_code == 200

    response = client.post(
        "/auth/login",
        data={
            "username": regular_user["username"],
            "password": DEFAULT_PASSWORD,
        },
    )

    assert response.status_code == 401


@pytest.mark.security
def test_inactive_user_existing_token_rejected(
    client,
    admin_headers,
    regular_user,
):
    response = client.patch(
        f"/users/{regular_user['id']}/status",
        json={"is_active": False},
        headers=admin_headers,
    )

    assert response.status_code == 200

    response = client.get(
        "/auth/me",
        headers=regular_user["headers"],
    )

    assert response.status_code == 401


# ==================================================
# PASSWORD MANAGEMENT
# ==================================================


@pytest.mark.security
def test_change_password(
    client,
    db,
    regular_user,
):
    user = get_db_user(
        db,
        regular_user["id"],
    )

    previous_hash = user.hashed_password

    response = client.put(
        "/users/me/password",
        json={
            "current_password": DEFAULT_PASSWORD,
            "new_password": NEW_PASSWORD,
        },
        headers=regular_user["headers"],
    )

    assert response.status_code == 200

    assert (
        response.json()["message"]
        == "Password updated successfully"
    )

    user = get_db_user(
        db,
        regular_user["id"],
    )

    assert user.hashed_password != previous_hash
    assert user.hashed_password != NEW_PASSWORD

    assert verify_password(
        NEW_PASSWORD,
        user.hashed_password,
    )


@pytest.mark.security
def test_change_password_wrong_current_password(
    client,
    db,
    regular_user,
):
    user = get_db_user(
        db,
        regular_user["id"],
    )

    previous_hash = user.hashed_password

    response = client.put(
        "/users/me/password",
        json={
            "current_password": "IncorrectPassword!",
            "new_password": NEW_PASSWORD,
        },
        headers=regular_user["headers"],
    )

    assert response.status_code == 400

    assert (
        response.json()["detail"]
        == "Incorrect current password"
    )

    user = get_db_user(
        db,
        regular_user["id"],
    )

    assert user.hashed_password == previous_hash


def test_change_password_same_password(
    client,
    auth_headers,
):
    response = client.put(
        "/users/me/password",
        json={
            "current_password": DEFAULT_PASSWORD,
            "new_password": DEFAULT_PASSWORD,
        },
        headers=auth_headers,
    )

    assert response.status_code == 400

    assert (
        response.json()["detail"]
        == "New password must be different"
    )


@pytest.mark.parametrize(
    "new_password",
    [
        "123",
        "A" * 129,
    ],
)
def test_invalid_new_password(
    client,
    auth_headers,
    new_password,
):
    response = client.put(
        "/users/me/password",
        json={
            "current_password": DEFAULT_PASSWORD,
            "new_password": new_password,
        },
        headers=auth_headers,
    )

    assert response.status_code == 422


@pytest.mark.security
def test_login_after_password_change(
    client,
    regular_user,
):
    response = client.put(
        "/users/me/password",
        json={
            "current_password": DEFAULT_PASSWORD,
            "new_password": NEW_PASSWORD,
        },
        headers=regular_user["headers"],
    )

    assert response.status_code == 200

    old_login = client.post(
        "/auth/login",
        data={
            "username": regular_user["username"],
            "password": DEFAULT_PASSWORD,
        },
    )

    assert old_login.status_code == 401

    new_login = client.post(
        "/auth/login",
        data={
            "username": regular_user["username"],
            "password": NEW_PASSWORD,
        },
    )

    assert new_login.status_code == 200
    assert "access_token" in new_login.json()


# ==================================================
# ACCESS CONTROL
# ==================================================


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


@pytest.mark.security
def test_regular_user_cannot_get_user(
    client,
    regular_user,
):
    response = client.get(
        f"/users/{regular_user['id']}",
        headers=regular_user["headers"],
    )

    assert response.status_code == 403


@pytest.mark.security
def test_regular_user_cannot_promote_itself(
    client,
    db,
    regular_user,
):
    response = client.patch(
        f"/users/{regular_user['id']}/role",
        json={"role": "admin"},
        headers=regular_user["headers"],
    )

    assert response.status_code == 403

    user = get_db_user(
        db,
        regular_user["id"],
    )

    assert user.role == "user"


@pytest.mark.security
def test_regular_user_cannot_change_status(
    client,
    db,
    regular_user,
    admin,
):
    response = client.patch(
        f"/users/{admin['id']}/status",
        json={"is_active": False},
        headers=regular_user["headers"],
    )

    assert response.status_code == 403

    user = get_db_user(db, admin["id"])

    assert user.is_active is True


@pytest.mark.security
def test_users_without_authentication(client):
    response = client.get("/users")

    assert response.status_code == 401

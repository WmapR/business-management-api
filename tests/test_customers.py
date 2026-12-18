
import pytest

from app.models.customer import Customer
from app.models.user import User


pytestmark = pytest.mark.integration


# ==================================================
# FIXTURES
# ==================================================


@pytest.fixture
def customer_data():
    return {
        "name": "Industrial Services SA",
        "email": "contact@industrial.com",
        "phone": "2991234567",
        "address": "Industrial Park 100",
    }


@pytest.fixture
def regular_user(client, create_test_user):
    data = {
        "username": "customeruser",
        "email": "customeruser@example.com",
        "password": "TestPassword2026!",
    }

    test_user = create_test_user(**data)

    return {
        **data,
        "id": test_user.id,
    }


@pytest.fixture
def auth_headers(client, regular_user):
    response = client.post(
        "/auth/login",
        data={
            "username": regular_user["username"],
            "password": regular_user["password"],
        },
    )

    assert response.status_code == 200

    return {
        "Authorization": (
            f"Bearer {response.json()['access_token']}"
        )
    }


@pytest.fixture
def admin_headers(client, db, regular_user):
    user = db.get(
        User,
        regular_user["id"],
    )

    assert user is not None

    user.role = "admin"

    db.commit()

    response = client.post(
        "/auth/login",
        data={
            "username": regular_user["username"],
            "password": regular_user["password"],
        },
    )

    assert response.status_code == 200

    return {
        "Authorization": (
            f"Bearer {response.json()['access_token']}"
        )
    }


@pytest.fixture
def created_customer(
    client,
    auth_headers,
    customer_data,
):
    response = client.post(
        "/customers",
        json=customer_data,
        headers=auth_headers,
    )

    assert response.status_code == 201

    return response.json()


# ==================================================
# CUSTOMER CREATION
# ==================================================


def test_create_customer(
    client,
    auth_headers,
    customer_data,
):
    response = client.post(
        "/customers",
        json=customer_data,
        headers=auth_headers,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["name"] == customer_data["name"]
    assert data["email"] == customer_data["email"]
    assert data["phone"] == customer_data["phone"]
    assert data["address"] == customer_data["address"]
    assert data["is_active"] is True
    assert "id" in data
    assert "created_at" in data


def test_create_customer_only_name(
    client,
    auth_headers,
):
    response = client.post(
        "/customers",
        json={"name": "New Customer"},
        headers=auth_headers,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["email"] is None
    assert data["phone"] is None
    assert data["address"] is None


def test_create_customer_persisted(
    db,
    created_customer,
):
    customer = db.get(
        Customer,
        created_customer["id"],
    )

    assert customer is not None
    assert customer.name == created_customer["name"]
    assert customer.is_active is True


def test_create_customer_missing_name(
    client,
    auth_headers,
):
    response = client.post(
        "/customers",
        json={},
        headers=auth_headers,
    )

    assert response.status_code == 422


def test_create_customer_short_name(
    client,
    auth_headers,
):
    response = client.post(
        "/customers",
        json={"name": "A"},
        headers=auth_headers,
    )

    assert response.status_code == 422


def test_create_customer_invalid_email(
    client,
    auth_headers,
    customer_data,
):
    response = client.post(
        "/customers",
        json={
            **customer_data,
            "email": "invalid-email",
        },
        headers=auth_headers,
    )

    assert response.status_code == 422


def test_create_customer_name_too_long(
    client,
    auth_headers,
):
    response = client.post(
        "/customers",
        json={"name": "A" * 201},
        headers=auth_headers,
    )

    assert response.status_code == 422


def test_customer_whitespace_normalization(
    client,
    auth_headers,
):
    response = client.post(
        "/customers",
        json={"name": "  Industrial Company  "},
        headers=auth_headers,
    )

    assert response.status_code == 201

    assert (
        response.json()["name"]
        == "Industrial Company"
    )


# ==================================================
# CUSTOMER LIST
# ==================================================


def test_list_customers_empty(
    client,
    auth_headers,
):
    response = client.get(
        "/customers",
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 0
    assert data["items"] == []


def test_list_customers(
    client,
    auth_headers,
    created_customer,
):
    response = client.get(
        "/customers",
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1
    assert len(data["items"]) == 1

    assert (
        data["items"][0]["id"]
        == created_customer["id"]
    )


def test_customer_pagination(
    client,
    auth_headers,
):
    for index in range(5):
        response = client.post(
            "/customers",
            json={
                "name": f"Customer {index}"
            },
            headers=auth_headers,
        )

        assert response.status_code == 201

    response = client.get(
        "/customers",
        params={
            "offset": 1,
            "limit": 2,
        },
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 5
    assert data["offset"] == 1
    assert data["limit"] == 2
    assert len(data["items"]) == 2

    assert data["items"][0]["name"] == "Customer 3"
    assert data["items"][1]["name"] == "Customer 2"


@pytest.mark.parametrize(
    "search",
    [
        "industrial",
        "INDUSTRIAL",
        "contact@industrial.com",
        "2991234567",
    ],
)
def test_customer_search(
    client,
    auth_headers,
    created_customer,
    search,
):
    response = client.get(
        "/customers",
        params={"search": search},
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1

    assert (
        data["items"][0]["id"]
        == created_customer["id"]
    )


def test_customer_search_no_results(
    client,
    auth_headers,
    created_customer,
):
    response = client.get(
        "/customers",
        params={"search": "nonexistent"},
        headers=auth_headers,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


def test_invalid_pagination(
    client,
    auth_headers,
):
    response = client.get(
        "/customers",
        params={"limit": 101},
        headers=auth_headers,
    )

    assert response.status_code == 422


# ==================================================
# CUSTOMER DETAILS
# ==================================================


def test_get_customer_by_id(
    client,
    auth_headers,
    created_customer,
):
    customer_id = created_customer["id"]

    response = client.get(
        f"/customers/{customer_id}",
        headers=auth_headers,
    )

    assert response.status_code == 200
    assert response.json()["id"] == customer_id


def test_get_customer_not_found(
    client,
    auth_headers,
):
    response = client.get(
        "/customers/999999",
        headers=auth_headers,
    )

    assert response.status_code == 404


# ==================================================
# CUSTOMER UPDATE
# ==================================================


def test_update_customer(
    client,
    auth_headers,
    created_customer,
):
    customer_id = created_customer["id"]

    updated_data = {
        "name": "Updated Industrial Services",
        "email": "updated@example.com",
        "phone": "2999876543",
        "address": "New Industrial Park",
    }

    response = client.put(
        f"/customers/{customer_id}",
        json=updated_data,
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["id"] == customer_id

    for field, value in updated_data.items():
        assert data[field] == value

    assert data["is_active"] is True

    persisted = client.get(
        f"/customers/{customer_id}",
        headers=auth_headers,
    )

    assert persisted.status_code == 200

    for field, value in updated_data.items():
        assert persisted.json()[field] == value


def test_update_customer_not_found(
    client,
    auth_headers,
    customer_data,
):
    response = client.put(
        "/customers/999999",
        json=customer_data,
        headers=auth_headers,
    )

    assert response.status_code == 404


# ==================================================
# CUSTOMER DEACTIVATION
# ==================================================


def test_admin_deactivate_customer(
    client,
    db,
    created_customer,
    admin_headers,
):
    customer_id = created_customer["id"]

    response = client.delete(
        f"/customers/{customer_id}",
        headers=admin_headers,
    )

    assert response.status_code == 204
    assert response.content == b""

    db.expire_all()

    customer = db.get(
        Customer,
        customer_id,
    )

    assert customer is not None
    assert customer.is_active is False

    active_response = client.get(
        "/customers",
        headers=admin_headers,
    )

    assert active_response.status_code == 200
    assert active_response.json()["total"] == 0

    all_response = client.get(
        "/customers",
        params={"active_only": False},
        headers=admin_headers,
    )

    assert all_response.status_code == 200
    assert all_response.json()["total"] == 1

    assert (
        all_response.json()["items"][0]["is_active"]
        is False
    )


def test_delete_customer_not_found(
    client,
    admin_headers,
):
    response = client.delete(
        "/customers/999999",
        headers=admin_headers,
    )

    assert response.status_code == 404


# ==================================================
# SECURITY
# ==================================================


@pytest.mark.security
def test_customers_without_authentication(
    client,
):
    response = client.get("/customers")

    assert response.status_code == 401


@pytest.mark.security
def test_regular_user_cannot_delete_customer(
    client,
    auth_headers,
    created_customer,
):
    customer_id = created_customer["id"]

    response = client.delete(
        f"/customers/{customer_id}",
        headers=auth_headers,
    )

    assert response.status_code == 403

    customer_response = client.get(
        f"/customers/{customer_id}",
        headers=auth_headers,
    )

    assert customer_response.status_code == 200

    assert (
        customer_response.json()["is_active"]
        is True
    )

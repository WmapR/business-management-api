
import importlib

import pytest
from sqlalchemy import select, func
from sqlalchemy.exc import SQLAlchemyError

from app.core.security import verify_password
from app.models.user import User
from app.schemas.user import UserCreate


cli = importlib.import_module("app.cli.create_admin")

pytestmark = pytest.mark.integration

PASSWORD = "TestAdminPassword2026!"


@pytest.fixture
def admin_data():
    return UserCreate(
        username="testadmin",
        email="testadmin@example.com",
        password=PASSWORD,
    )


def simulate_cli(
    monkeypatch,
    username="testadmin",
    email="testadmin@example.com",
    password=PASSWORD,
    confirmation=PASSWORD,
    approve="y",
):
    answers = iter([username, email, approve])
    passwords = iter([password, confirmation])

    monkeypatch.setattr(
        "builtins.input",
        lambda prompt="": next(answers),
    )

    monkeypatch.setattr(
        cli,
        "getpass",
        lambda prompt="": next(passwords),
    )


# ==========================================
# ADMINISTRATOR CREATION
# ==========================================

def test_create_first_admin(db, admin_data):
    user_id = cli.create_admin(admin_data)

    user = db.get(User, user_id)

    assert user is not None
    assert user.username == "testadmin"
    assert user.role == "admin"
    assert user.is_active is True
    assert user.token_version == 0


def test_admin_password_is_hashed(db, admin_data):
    user_id = cli.create_admin(admin_data)

    user = db.get(User, user_id)

    assert user.hashed_password != PASSWORD

    assert verify_password(
        PASSWORD,
        user.hashed_password,
    )


def test_admin_can_login(client, admin_data):
    cli.create_admin(admin_data)

    response = client.post(
        "/auth/login",
        data={
            "username": admin_data.username,
            "password": PASSWORD,
        },
    )

    assert response.status_code == 200

    token = response.json()["access_token"]

    profile = client.get(
        "/auth/me",
        headers={
            "Authorization": f"Bearer {token}"
        },
    )

    assert profile.status_code == 200
    assert profile.json()["role"] == "admin"


def test_admin_username_normalization(db):
    data = UserCreate(
        username="TESTADMIN",
        email="TESTADMIN@example.com",
        password=PASSWORD,
    )

    user_id = cli.create_admin(data)

    user = db.get(User, user_id)

    assert user.username == "testadmin"
    assert user.email == "testadmin@example.com"


# ==========================================
# SECURITY RESTRICTIONS
# ==========================================

@pytest.mark.security
def test_second_admin_is_rejected(db, admin_data):
    cli.create_admin(admin_data)

    second = UserCreate(
        username="secondadmin",
        email="secondadmin@example.com",
        password=PASSWORD,
    )

    with pytest.raises(
        ValueError,
        match="administrator already exists",
    ):
        cli.create_admin(second)

    count = db.scalar(
        select(func.count(User.id))
        .where(User.role == "admin")
    )

    assert count == 1


@pytest.mark.security
def test_inactive_admin_blocks_initialization(
    create_test_user,
    admin_data,
):
    create_test_user(
        username="inactiveadmin",
        email="inactive@example.com",
        password=PASSWORD,
        role="admin",
        active=False,
    )

    with pytest.raises(
        ValueError,
        match="administrator already exists",
    ):
        cli.create_admin(admin_data)


@pytest.mark.parametrize(
    "username,email",
    [
        ("testadmin", "another@example.com"),
        ("anotheruser", "testadmin@example.com"),
    ],
)
def test_duplicate_user_rejected(
    create_test_user,
    admin_data,
    username,
    email,
):
    create_test_user(
        username=username,
        email=email,
        password=PASSWORD,
    )

    with pytest.raises(
        ValueError,
        match="Username or email already registered",
    ):
        cli.create_admin(admin_data)


# ==========================================
# COMMAND LINE INTERFACE
# ==========================================

def test_cli_success(monkeypatch, capsys, db):
    simulate_cli(monkeypatch)

    result = cli.main()

    output = capsys.readouterr().out

    assert result == 0
    assert "Administrator created successfully" in output
    assert PASSWORD not in output

    user = db.scalar(
        select(User)
        .where(User.username == "testadmin")
    )

    assert user is not None
    assert user.role == "admin"


def test_cli_password_mismatch(monkeypatch, capsys):
    simulate_cli(
        monkeypatch,
        confirmation="DifferentPassword2026!",
    )

    assert cli.main() == 1

    assert (
        "Passwords do not match"
        in capsys.readouterr().out
    )


def test_cli_short_password(monkeypatch, capsys):
    simulate_cli(
        monkeypatch,
        password="Short123",
        confirmation="Short123",
    )

    assert cli.main() == 1

    assert (
        "at least 12 characters"
        in capsys.readouterr().out
    )


@pytest.mark.parametrize(
    "username,email",
    [
        ("invalid user!", "admin@example.com"),
        ("testadmin", "invalid-email"),
    ],
)
def test_cli_invalid_data(
    monkeypatch,
    capsys,
    username,
    email,
):
    simulate_cli(
        monkeypatch,
        username=username,
        email=email,
    )

    assert cli.main() == 1

    assert (
        "Invalid user data"
        in capsys.readouterr().out
    )


def test_cli_cancelled(monkeypatch, capsys, db):
    simulate_cli(
        monkeypatch,
        approve="n",
    )

    assert cli.main() == 1

    assert (
        "Operation cancelled"
        in capsys.readouterr().out
    )

    assert db.scalar(
        select(func.count(User.id))
    ) == 0


def test_cli_existing_admin(
    monkeypatch,
    capsys,
    admin_data,
):
    cli.create_admin(admin_data)

    simulate_cli(
        monkeypatch,
        username="anotheradmin",
        email="another@example.com",
    )

    assert cli.main() == 1

    assert (
        "administrator already exists"
        in capsys.readouterr().out
    )


def test_cli_database_error(monkeypatch, capsys):
    simulate_cli(monkeypatch)

    def fail(data):
        raise SQLAlchemyError("Simulated error")

    monkeypatch.setattr(cli, "create_admin", fail)

    assert cli.main() == 1

    assert (
        "Database operation failed"
        in capsys.readouterr().out
    )


@pytest.mark.parametrize(
    "exception",
    [KeyboardInterrupt, EOFError],
)
def test_cli_interrupted(
    monkeypatch,
    capsys,
    exception,
):
    def interrupt(prompt=""):
        raise exception()

    monkeypatch.setattr(
        "builtins.input",
        interrupt,
    )

    assert cli.main() == 1

    assert (
        "Operation cancelled"
        in capsys.readouterr().out
    )

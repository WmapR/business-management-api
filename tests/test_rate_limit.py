
from datetime import timedelta

import pytest
from sqlalchemy import func, select, update

from app.config import settings
from app.models.login_attempt import LoginAttempt


pytestmark = pytest.mark.security


def login(client, username, password="WrongPassword123!"):

    return client.post(
        "/auth/login",
        data={
            "username": username,
            "password": password,
        },
    )


def test_login_user_ip_limit(client):

    for _ in range(settings.login_user_ip_limit):

        response = login(client, "unknownuser")

        assert response.status_code == 401

    response = login(client, "unknownuser")

    assert response.status_code == 429

    assert int(response.headers["Retry-After"]) > 0


def test_login_username_case_normalization(client):

    for _ in range(settings.login_user_ip_limit):

        assert login(
            client,
            "TESTUSER",
        ).status_code == 401

    assert login(
        client,
        "testuser",
    ).status_code == 429


def test_login_ip_limit(client, monkeypatch):

    monkeypatch.setattr(
        settings,
        "login_ip_limit",
        3,
    )

    for index in range(3):

        assert login(
            client,
            f"user{index}",
        ).status_code == 401

    assert login(
        client,
        "anotheruser",
    ).status_code == 429


def test_different_user_has_separate_limit(client):

    for _ in range(settings.login_user_ip_limit):

        login(client, "firstuser")

    assert login(
        client,
        "firstuser",
    ).status_code == 429

    assert login(
        client,
        "seconduser",
    ).status_code == 401


def test_login_limit_expires(client, db):

    for _ in range(settings.login_user_ip_limit):

        login(client, "testuser")

    assert login(
        client,
        "testuser",
    ).status_code == 429

    now = db.scalar(
        select(func.clock_timestamp())
    )

    db.execute(
        update(LoginAttempt).values(
            expires_at=now - timedelta(seconds=1)
        )
    )

    db.commit()

    assert login(
        client,
        "testuser",
    ).status_code == 401


def test_valid_password_blocked_after_limit(
    client,
    create_test_user,
):

    password = "ValidPassword2026!"

    create_test_user(
        username="testuser",
        email="testuser@example.com",
        password=password,
    )

    for _ in range(settings.login_user_ip_limit):

        login(client, "testuser")

    response = login(
        client,
        "testuser",
        password,
    )

    assert response.status_code == 429

    assert "access_token" not in response.json()


def test_successful_login_counts(
    client,
    create_test_user,
):

    password = "ValidPassword2026!"

    create_test_user(
        username="testuser",
        email="testuser@example.com",
        password=password,
    )

    for _ in range(settings.login_user_ip_limit):

        response = login(
            client,
            "testuser",
            password,
        )

        assert response.status_code == 200

    assert login(
        client,
        "testuser",
        password,
    ).status_code == 429


def test_rate_limit_does_not_store_raw_username(
    client,
    db,
):

    login(client, "privateusername")

    records = db.scalars(
        select(LoginAttempt)
    ).all()

    assert len(records) == 2

    for record in records:

        assert len(record.key) == 64
        assert "privateusername" not in record.key
        assert record.attempts == 1

def test_concurrent_login_user_ip_limit(monkeypatch):

    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    from fastapi import HTTPException

    from app.database import SessionLocal
    from app.services.rate_limit_service import (
        check_login_rate_limit,
    )

    monkeypatch.setattr(
        settings,
        "login_user_ip_limit",
        5,
    )

    monkeypatch.setattr(
        settings,
        "login_ip_limit",
        30,
    )

    workers = 10
    barrier = Barrier(workers)

    def attempt():

        with SessionLocal() as session:

            barrier.wait(timeout=15)

            try:

                check_login_rate_limit(
                    db=session,
                    username="concurrentuser",
                    ip_address="192.0.2.10",
                )

                return 200

            except HTTPException as exc:

                return exc.status_code

    with ThreadPoolExecutor(
        max_workers=workers
    ) as executor:

        results = list(
            executor.map(
                lambda _: attempt(),
                range(workers),
            )
        )

    assert results.count(200) == 5
    assert results.count(429) == 5


def test_concurrent_login_ip_limit(monkeypatch):

    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    from fastapi import HTTPException

    from app.database import SessionLocal
    from app.services.rate_limit_service import (
        check_login_rate_limit,
    )

    monkeypatch.setattr(
        settings,
        "login_ip_limit",
        3,
    )

    workers = 8
    barrier = Barrier(workers)

    def attempt(index):

        with SessionLocal() as session:

            barrier.wait(timeout=15)

            try:

                check_login_rate_limit(
                    db=session,
                    username=f"concurrentuser{index}",
                    ip_address="192.0.2.20",
                )

                return 200

            except HTTPException as exc:

                return exc.status_code

    with ThreadPoolExecutor(
        max_workers=workers
    ) as executor:

        results = list(
            executor.map(
                attempt,
                range(workers),
            )
        )

    assert results.count(200) == 3
    assert results.count(429) == 5

def test_blocked_ip_does_not_create_new_keys(
    client,
    db,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "login_ip_limit",
        2,
    )

    for index in range(10):

        response = client.post(
            "/auth/login",
            data={
                "username": f"unknown{index}",
                "password": "WrongPassword123!",
            },
        )

        expected = 401 if index < 2 else 429

        assert response.status_code == expected

    count = db.scalar(
        select(func.count())
        .select_from(LoginAttempt)
    )

    assert count == 3


def test_cleanup_expired_attempts(db):

    from app.services.rate_limit_service import (
        cleanup_expired_attempts,
    )

    now = db.scalar(
        select(func.clock_timestamp())
    )

    db.add_all([
        LoginAttempt(
            key="a" * 64,
            attempts=1,
            expires_at=now - timedelta(minutes=5),
        ),
        LoginAttempt(
            key="b" * 64,
            attempts=2,
            expires_at=now - timedelta(minutes=1),
        ),
        LoginAttempt(
            key="c" * 64,
            attempts=3,
            expires_at=now + timedelta(minutes=15),
        ),
    ])

    db.commit()

    deleted = cleanup_expired_attempts(db)

    assert deleted == 2

    remaining = db.scalars(
        select(LoginAttempt)
    ).all()

    assert len(remaining) == 1
    assert remaining[0].key == "c" * 64


def test_cleanup_respects_batch_size(db):

    from app.services.rate_limit_service import (
        cleanup_expired_attempts,
    )

    now = db.scalar(
        select(func.clock_timestamp())
    )

    for index in range(5):

        db.add(
            LoginAttempt(
                key=str(index).zfill(64),
                attempts=1,
                expires_at=now - timedelta(minutes=5),
            )
        )

    db.commit()

    assert cleanup_expired_attempts(
        db,
        batch_size=2,
    ) == 2

    assert cleanup_expired_attempts(
        db,
        batch_size=2,
    ) == 2

    assert cleanup_expired_attempts(
        db,
        batch_size=2,
    ) == 1

    assert cleanup_expired_attempts(db) == 0

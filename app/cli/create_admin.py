
from getpass import getpass

from pydantic import ValidationError
from sqlalchemy import or_, select, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.config import settings
from app.core.security import hash_password
from app.database import SessionLocal
from app.models.user import User
from app.schemas.user import UserCreate


def create_admin(data: UserCreate) -> int:

    username = data.username.lower()
    email = data.email.lower()

    with SessionLocal() as db:

        try:
            # Prevent concurrent administrator initialization.
            db.execute(
                text("SELECT pg_advisory_xact_lock(81001)")
            )

            existing_admin = db.scalar(
                select(User.id)
                .where(User.role == "admin")
                .limit(1)
            )

            if existing_admin is not None:
                raise ValueError(
                    "An administrator already exists. "
                    "Use the user management module."
                )

            existing_user = db.scalar(
                select(User.id)
                .where(
                    or_(
                        User.username == username,
                        User.email == email,
                    )
                )
                .limit(1)
            )

            if existing_user is not None:
                raise ValueError(
                    "Username or email already registered."
                )

            user = User(
                username=username,
                email=email,
                hashed_password=hash_password(
                    data.password
                ),
                role="admin",
                is_active=True,
                token_version=0,
            )

            db.add(user)
            db.flush()

            user_id = user.id

            db.commit()

            return user_id

        except IntegrityError:
            db.rollback()

            raise ValueError(
                "Username or email already registered."
            ) from None

        except Exception:
            db.rollback()
            raise


def main() -> int:

    print()
    print("=" * 55)
    print(" WMSI SOFTWARE SOLUTIONS")
    print(" Business Management API")
    print(" Administrator Setup")
    print("=" * 55)
    print()

    print(f"Environment: {settings.environment}")
    print()

    try:
        username = input("Username: ").strip()
        email = input("Email: ").strip()

        password = getpass("Password: ")
        confirmation = getpass("Confirm password: ")

        if password != confirmation:
            print()
            print("[ERROR] Passwords do not match.")
            return 1

        if len(password) < 12:
            print()
            print(
                "[ERROR] Administrator password "
                "must contain at least 12 characters."
            )
            return 1

        data = UserCreate(
            username=username,
            email=email,
            password=password,
        )

        confirm = input(
            "Create administrator? [y/N]: "
        ).strip().lower()

        if confirm != "y":
            print("[INFO] Operation cancelled.")
            return 1

        user_id = create_admin(data)

        print()
        print("=" * 55)
        print("[OK] Administrator created successfully.")
        print(f"User ID: {user_id}")
        print(f"Username: {data.username.lower()}")
        print("Role: admin")
        print("=" * 55)

        return 0

    except ValidationError as exc:

        print()
        print("[ERROR] Invalid user data.")

        for error in exc.errors(
            include_input=False,
            include_context=False,
            include_url=False,
        ):
            field = ".".join(
                str(part) for part in error["loc"]
            )

            print(f" - {field}: {error['msg']}")

        return 1

    except ValueError as exc:
        print(f"[ERROR] {exc}")
        return 1

    except SQLAlchemyError:
        print("[ERROR] Database operation failed.")
        return 1

    except (KeyboardInterrupt, EOFError):
        print()
        print("[INFO] Operation cancelled.")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

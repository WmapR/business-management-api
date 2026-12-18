
import logging

from sqlalchemy.exc import SQLAlchemyError

from app.database import SessionLocal
from app.services.rate_limit_service import (
    cleanup_expired_attempts,
)


logger = logging.getLogger(__name__)


def run_cleanup(
    batch_size: int = 1000,
    max_batches: int = 100,
) -> int:

    total = 0

    with SessionLocal() as db:

        for _ in range(max_batches):

            deleted = cleanup_expired_attempts(
                db,
                batch_size=batch_size,
            )

            total += deleted

            if deleted < batch_size:
                break

    return total


def main() -> int:

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
    )

    try:

        total = run_cleanup()

        logger.info(
            "Expired login attempts removed: %s",
            total,
        )

        return 0

    except SQLAlchemyError:

        logger.error(
            "Login attempts cleanup failed"
        )

        return 1


if __name__ == "__main__":
    raise SystemExit(main())

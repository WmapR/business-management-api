
from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    status,
)

from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import (
    get_current_user,
    require_admin,
)

from app.core.security import (
    create_access_token,
    hash_password,
    verify_password,
)

from app.database import get_db
from app.models.user import User

from app.schemas.user import (
    Token,
    UserCreate,
    UserResponse,
)

from app.services.rate_limit_service import (
    check_login_rate_limit,
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


# Used to reduce timing differences for unknown users.
DUMMY_PASSWORD_HASH = hash_password(
    "dummy-password-not-used-for-authentication"
)


# ==========================================
# REGISTER USER - ADMIN ONLY
# ==========================================

@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)],
)
def register(
    data: UserCreate,
    db: Annotated[Session, Depends(get_db)],
):

    username = data.username.lower()
    email = data.email.lower()

    existing_user = db.scalar(
        select(User).where(
            or_(
                User.username == username,
                User.email == email,
            )
        )
    )

    if existing_user:

        raise HTTPException(
            status_code=409,
            detail="Username or email already registered",
        )

    user = User(
        username=username,
        email=email,
        hashed_password=hash_password(data.password),
        role="user",
        is_active=True,
        token_version=0,
    )

    db.add(user)

    try:

        db.commit()

    except IntegrityError:

        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Username or email already registered",
        )

    db.refresh(user)

    return user


# ==========================================
# LOGIN
# ==========================================

@router.post(
    "/login",
    response_model=Token,
)
def login(
    request: Request,
    form_data: Annotated[
        OAuth2PasswordRequestForm,
        Depends(),
    ],
    db: Annotated[Session, Depends(get_db)],
):

    username = form_data.username.lower()

    ip_address = (
        request.client.host
        if request.client
        else "unknown"
    )

    check_login_rate_limit(
        db=db,
        username=username,
        ip_address=ip_address,
    )

    user = db.scalar(
        select(User).where(
            User.username == username
        )
    )

    password_hash = (
        user.hashed_password
        if user is not None
        else DUMMY_PASSWORD_HASH
    )

    valid_password = verify_password(
        form_data.password,
        password_hash,
    )

    if (
        user is None
        or not valid_password
        or not user.is_active
    ):

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return Token(
        access_token=create_access_token(
            user_id=user.id,
            token_version=user.token_version,
        )
    )


# ==========================================
# CURRENT USER PROFILE
# ==========================================

@router.get(
    "/me",
    response_model=UserResponse,
)
def get_profile(
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):

    return current_user

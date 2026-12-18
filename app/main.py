import logging

from fastapi import FastAPI, HTTPException, Request
from sqlalchemy.exc import SQLAlchemyError

from app.config import settings
from app.database import check_database

from app.routers import (
    auth,
    customers,
    products,
    users,
    orders,
    dashboard,
    inventory,
)


logger = logging.getLogger(__name__)


# ==========================================
# APPLICATION
# ==========================================

app = FastAPI(
    title=settings.app_name,
    description=(
        "RESTful API for business management, "
        "customers, products, orders, sales, "
        "inventory and business analytics."
    ),
    version=settings.app_version,
    debug=settings.debug,
    docs_url=(
        "/docs"
        if settings.docs_enabled
        else None
    ),
    redoc_url=(
        "/redoc"
        if settings.docs_enabled
        else None
    ),
    openapi_url=(
        "/openapi.json"
        if settings.docs_enabled
        else None
    ),
    contact={
        "name": "WMSI Soluciones",
        "url": "https://wmsisoluciones.net",
    },
)


# ==========================================
# SECURITY HEADERS
# ==========================================

@app.middleware("http")
async def security_headers(
    request: Request,
    call_next,
):

    response = await call_next(request)

    response.headers["X-Content-Type-Options"] = (
        "nosniff"
    )

    response.headers["X-Frame-Options"] = (
        "DENY"
    )

    response.headers["Referrer-Policy"] = (
        "no-referrer"
    )

    response.headers["Permissions-Policy"] = (
        "camera=(), microphone=(), geolocation=()"
    )

    response.headers["Cache-Control"] = (
        "no-store"
    )

    return response


# ==========================================
# ROUTERS
# ==========================================

app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(products.router)
app.include_router(users.router)
app.include_router(orders.router)
app.include_router(dashboard.router)
app.include_router(inventory.router)


# ==========================================
# GENERAL
# ==========================================

@app.get("/", tags=["General"])
def root():

    return {
        "application": settings.app_name,
        "version": settings.app_version,
        "status": "running",
        "developer": "WMSI Soluciones",
    }


# ==========================================
# HEALTH CHECKS
# ==========================================

@app.get("/health", tags=["Health"])
def health_check():

    return {
        "status": "healthy",
        "service": "business-management-api",
    }


@app.get("/health/database", tags=["Health"])
def database_health():

    try:

        check_database()

        return {
            "status": "healthy",
            "database": "PostgreSQL",
            "connection": "successful",
        }

    except SQLAlchemyError:

        logger.error("Database connection failed")

        raise HTTPException(
            status_code=503,
            detail="Database connection failed",
        )
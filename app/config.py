from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):

    # Application
    app_name: str = "Business Management API"
    app_version: str = "0.1.0"

    environment: Literal[
        "development",
        "testing",
        "production",
    ] = "development"

    debug: bool = False

    # Database
    database_url: str = Field(repr=False)

    # JWT Security
    secret_key: str = Field(
        min_length=32,
        repr=False,
    )

    algorithm: Literal["HS256"] = "HS256"

    access_token_expire_minutes: int = Field(
        default=60,
        ge=1,
        le=1440,
    )

    # API Documentation
    enable_docs: bool = True
        # Login Rate Limiting
    login_user_ip_limit: int = Field(
        default=5,
        ge=1,
        le=1000,
    )

    login_ip_limit: int = Field(
        default=30,
        ge=1,
        le=10000,
    )

    login_window_seconds: int = Field(
        default=900,
        ge=1,
        le=86400,
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        hide_input_in_errors=True,
    )

    @field_validator("secret_key")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:

        if not value.strip():
            raise ValueError(
                "JWT secret key cannot be empty"
            )

        if value != value.strip():
            raise ValueError(
                "JWT secret key cannot contain "
                "leading or trailing whitespace"
            )

        return value

    @model_validator(mode="after")
    def validate_production_settings(self):

        if self.environment == "production":

            if self.debug:
                raise ValueError(
                    "Debug mode must be disabled "
                    "in production"
                )

            if len(self.secret_key) < 64:
                raise ValueError(
                    "Production JWT secret key "
                    "must contain at least 64 characters"
                )

        return self

    @property
    def docs_enabled(self) -> bool:

        return (
            self.enable_docs
            and self.environment != "production"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
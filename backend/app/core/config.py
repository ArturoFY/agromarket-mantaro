from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuración centralizada de AgroMarket Mantaro."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "AgroMarket Mantaro"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    TIMEZONE: str = "America/Lima"
    CURRENCY: str = "PEN"
    PRIMARY_UNIT: str = "kg"

    # Base de datos (PostgreSQL en producción VPS; SQLite local por defecto para desarrollo rápido)
    DATABASE_URL: str = "sqlite:///./agromarket_mantaro.db"

    # Seguridad JWT (en producción VPS definir vía variable de entorno fuerte de >=32 bytes)
    JWT_SECRET_KEY: str = "dev-agromarket-mantaro-clave-local-cambiar-en-vps-2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    # CORS (lista separada por comas)
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080,http://localhost"

    # Semilla inicial de demostración
    AUTO_SEED_DEMO: bool = True

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.services.seed_data import seed_database_if_empty


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    Base.metadata.create_all(bind=engine)
    if settings.AUTO_SEED_DEMO:
        db = SessionLocal()
        try:
            seed_database_if_empty(db)
        except IntegrityError:
            db.rollback()
        finally:
            db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="AgroMarket Mantaro — API Integrada",
        description=(
            "Sistema integrado de comercialización agrícola inteligente para los productores "
            "del Valle del Mantaro (Junín, Perú). Incluye módulos de comercialización (OE01), "
            "inventarios y pedidos ACID (OE02), modelos matemáticos de logística y rentabilidad (OE03) "
            "y analítica/estimación de demanda agrícola (OE04)."
        ),
        version=settings.APP_VERSION,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.middleware("http")
    async def security_headers_middleware(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        return response

    app.include_router(api_router)
    return app


app = create_app()

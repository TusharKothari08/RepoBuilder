"""Main FastAPI Application Entrypoint for RepoPilot AI Service."""
import hmac
from contextlib import asynccontextmanager
import time
import uuid

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from app.api.routers import architecture, evaluation, health, impact, ingest, logs, query, security
from app.core.config import settings
from app.core.logging_config import configure_logging, get_logger, request_id_ctx
from app.core.metrics import (
    HTTP_REQUEST_DURATION_SECONDS,
    HTTP_REQUESTS_TOTAL,
    render_metrics,
)
from app.core.security import verify_service_auth

configure_logging(settings.LOG_LEVEL)
logger = get_logger("repopilot.main")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.validate_production_config()
    logger.info(
        "RepoPilot AI Service starting",
        extra={
            "environment": settings.ENVIRONMENT,
            "vector_backend": settings.VECTOR_STORE_BACKEND,
            "embedding_provider": settings.EMBEDDING_PROVIDER,
            "llm_provider": settings.LLM_PROVIDER,
            "auth_required": settings.REQUIRE_AUTH,
            "hmac_enabled": settings.AI_SERVICE_HMAC_ENABLED,
        },
    )
    yield
    logger.info("RepoPilot AI Service shutting down")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Intelligent RAG Codebase Ingestion, Hybrid Semantic Search, and Log Investigation Engine.",
    lifespan=lifespan,
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
    openapi_url=None if settings.is_production else "/openapi.json",
)

# Restrictive CORS — internal service accessed by Node backend only
allowed_origins = settings.parsed_allowed_origins
if allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Internal-API-Key", "X-Request-Id", "X-Service-Timestamp", "X-Service-Signature"],
    )


@app.middleware("http")
async def observability_middleware(request: Request, call_next):
    req_id = request.headers.get("X-Request-Id") or str(uuid.uuid4())
    token = request_id_ctx.set(req_id)
    start_time = time.time()
    try:
        response = await call_next(request)
    except Exception:
        duration = time.time() - start_time
        HTTP_REQUESTS_TOTAL.labels(method=request.method, path=request.url.path, status_code="500").inc()
        HTTP_REQUEST_DURATION_SECONDS.labels(method=request.method, path=request.url.path).observe(duration)
        logger.exception("Unhandled exception during request", extra={"method": request.method, "path": request.url.path})
        request_id_ctx.reset(token)
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal AI service error", "request_id": req_id},
        )

    duration = time.time() - start_time
    process_time_ms = round(duration * 1000, 2)
    response.headers["X-Process-Time-Ms"] = str(process_time_ms)
    response.headers["X-Request-Id"] = req_id

    if request.url.path != "/metrics":
        # Group dynamic path segments for clean metric cardinality
        route = request.scope.get("route")
        metric_path = route.path if route else request.url.path
        HTTP_REQUESTS_TOTAL.labels(
            method=request.method,
            path=metric_path,
            status_code=str(response.status_code),
        ).inc()
        HTTP_REQUEST_DURATION_SECONDS.labels(method=request.method, path=metric_path).observe(duration)
        logger.info(
            "Request completed",
            extra={
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": process_time_ms,
            },
        )

    request_id_ctx.reset(token)
    return response


# Unauthenticated liveness/readiness health router
app.include_router(health.router)

# All operational routers require service-to-service authentication
auth_deps = [Depends(verify_service_auth)]
app.include_router(ingest.router, dependencies=auth_deps)
app.include_router(query.router, dependencies=auth_deps)
app.include_router(logs.router, dependencies=auth_deps)
app.include_router(evaluation.router, dependencies=auth_deps)
app.include_router(architecture.router, dependencies=auth_deps)
app.include_router(security.router, dependencies=auth_deps)
app.include_router(impact.router, dependencies=auth_deps)


@app.get("/metrics", include_in_schema=False)
async def prometheus_metrics(request: Request):
    if settings.PROTECT_METRICS:
        if settings.METRICS_TOKEN:
            auth = request.headers.get("Authorization", "")
            provided = auth[7:].strip() if auth.startswith("Bearer ") else ""
            if not hmac.compare_digest(provided.encode("utf-8"), settings.METRICS_TOKEN.encode("utf-8")):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid or missing metrics bearer token.",
                )
        else:
            await verify_service_auth(request, request.headers.get("X-Internal-API-Key"))
    data, content_type = render_metrics()
    return Response(content=data, media_type=content_type)


@app.get("/")
def root():
    return {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "ONLINE",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)

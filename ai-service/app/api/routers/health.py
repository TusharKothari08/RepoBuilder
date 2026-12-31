"""Health and System Status API Router."""
from fastapi import APIRouter, Depends, Response, status

from app.core.config import settings
from app.core.metrics import INDEXED_REPOS_GAUGE
from app.core.security import verify_service_auth
from app.models.schemas import HealthResponse
from app.vectorstore.store import PersistentVectorStore

router = APIRouter(prefix="/api/health", tags=["System Health"])


@router.get("", response_model=HealthResponse)
def get_health_status(response: Response):
    """Returns AI service health, configured models, and live vector store connectivity."""
    vector_status = {"backend": settings.VECTOR_STORE_BACKEND, "status": "UNKNOWN"}
    total_repos = 0
    overall = "HEALTHY"

    try:
        vector_store = PersistentVectorStore.get_instance()
        vector_status = vector_store.ping()
        if vector_status.get("status") != "CONNECTED":
            overall = "DEGRADED"
        else:
            repos = vector_store.list_indexed_repositories()
            total_repos = len(repos)
            INDEXED_REPOS_GAUGE.set(total_repos)
    except Exception as exc:
        vector_status = {
            "backend": settings.VECTOR_STORE_BACKEND,
            "status": "DISCONNECTED",
            "error": str(exc),
        }
        overall = "DEGRADED"

    if overall != "HEALTHY" and settings.is_production:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return HealthResponse(
        status=overall,
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        active_embedding_provider=settings.EMBEDDING_PROVIDER,
        active_llm_provider=settings.LLM_PROVIDER,
        total_indexed_repos=total_repos,
        vector_store=vector_status,
    )


@router.get("/repositories", dependencies=[Depends(verify_service_auth)])
def list_indexed_repositories():
    """Lists all repositories currently indexed in the vector store (internal auth required)."""
    vector_store = PersistentVectorStore.get_instance()
    return {"repositories": vector_store.list_indexed_repositories()}

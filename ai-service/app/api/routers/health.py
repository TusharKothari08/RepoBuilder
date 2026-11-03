"""Health and System Status API Router."""
from fastapi import APIRouter
from app.models.schemas import HealthResponse
from app.vectorstore.store import PersistentVectorStore
from app.core.config import settings

router = APIRouter(prefix="/api/health", tags=["System Health"])

@router.get("", response_model=HealthResponse)
def get_health_status():
    """Returns AI service health, configured models, and vector store statistics."""
    vector_store = PersistentVectorStore.get_instance()
    repos = vector_store.list_indexed_repositories()

    return HealthResponse(
        status="HEALTHY",
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        active_embedding_provider=settings.EMBEDDING_PROVIDER,
        active_llm_provider=settings.LLM_PROVIDER,
        total_indexed_repos=len(repos)
    )

@router.get("/repositories")
def list_indexed_repositories():
    """Lists all repositories currently indexed in the persistent vector store."""
    vector_store = PersistentVectorStore.get_instance()
    return {"repositories": vector_store.list_indexed_repositories()}

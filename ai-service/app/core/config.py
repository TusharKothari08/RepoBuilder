"""Configuration settings for RepoPilot AI Service."""
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional, List
import os


INSECURE_API_KEYS = {
    "",
    "change-me",
    "change-this-in-production",
    "repopilot-internal-key",
    "dev-key",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Service Information
    APP_NAME: str = "RepoPilot AI Retrieval & Reasoning Service"
    APP_VERSION: str = "2.0.0"
    ENVIRONMENT: str = "development"
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    DEBUG: bool = False
    LOG_LEVEL: str = "INFO"

    # Service-to-Service Authentication
    AI_SERVICE_API_KEY: str = ""
    AI_SERVICE_HMAC_ENABLED: bool = False
    AI_SERVICE_HMAC_MAX_SKEW_SECONDS: int = 300
    REQUIRE_AUTH: bool = True
    PROTECT_METRICS: bool = False
    METRICS_TOKEN: str = ""

    # Network & CORS (restrictive by default — internal service only)
    ALLOWED_ORIGINS: str = ""

    # Storage Paths (used only when VECTOR_STORE_BACKEND == "local")
    DATA_DIR: str = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "data",
    )
    VECTOR_STORE_DIR: str = os.path.join(DATA_DIR, "vector_stores")
    CACHE_DIR: str = os.path.join(DATA_DIR, "cache")

    # Vector Database Configuration
    # Options: "qdrant" (production default), "local" (dev/test only)
    VECTOR_STORE_BACKEND: str = "qdrant"
    QDRANT_URL: str = "http://localhost:6333"
    QDRANT_API_KEY: Optional[str] = None
    QDRANT_COLLECTION_NAME: str = "repopilot_code_chunks"
    QDRANT_TIMEOUT_SECONDS: int = 30

    # Ingestion & Chunking
    CHUNK_SIZE_LINES: int = 40
    CHUNK_OVERLAP_LINES: int = 8
    MAX_FILE_SIZE_BYTES: int = 1024 * 512  # 512 KB
    MAX_REPO_FILES: int = 2000

    # Mock Provider Guard (must be explicitly true for offline dev/CI)
    ALLOW_MOCK_PROVIDERS: bool = False

    # Embeddings Configuration
    # Options: "openai", "gemini", "fastembed", "sentence_transformers", "ollama", "deterministic_mock"
    EMBEDDING_PROVIDER: str = "fastembed"
    EMBEDDING_MODEL_NAME: str = "BAAI/bge-small-en-v1.5"
    EMBEDDING_DIMENSION: int = 384
    OPENAI_API_KEY: Optional[str] = None
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"
    GEMINI_API_KEY: Optional[str] = None

    # LLM Provider Configuration
    # Options: "openai", "gemini", "anthropic", "ollama", "deterministic_mock"
    LLM_PROVIDER: str = "openai"
    LLM_MODEL_NAME: str = "gpt-4o-mini"
    ANTHROPIC_API_KEY: Optional[str] = None
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    HTTP_TIMEOUT_SECONDS: float = 45.0
    HTTP_MAX_RETRIES: int = 2

    # Hybrid Retrieval Weights
    HYBRID_ALPHA: float = 0.65  # 0.65 dense semantic + 0.35 lexical BM25
    DEFAULT_TOP_K: int = 6
    MAX_CONTEXT_CHUNKS: int = 8

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() == "production"

    @property
    def parsed_allowed_origins(self) -> List[str]:
        if not self.ALLOWED_ORIGINS.strip():
            return []
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    def validate_production_config(self) -> None:
        """Fail fast on insecure or mock configuration in production."""
        if not self.is_production:
            return

        if not self.REQUIRE_AUTH:
            raise RuntimeError("REQUIRE_AUTH must be true in production.")

        if self.AI_SERVICE_API_KEY in INSECURE_API_KEYS or len(self.AI_SERVICE_API_KEY) < 32:
            raise RuntimeError(
                "AI_SERVICE_API_KEY must be set to a strong secret (at least 32 characters) in production."
            )

        if not self.ALLOW_MOCK_PROVIDERS:
            if self.EMBEDDING_PROVIDER.lower() == "deterministic_mock":
                raise RuntimeError(
                    "EMBEDDING_PROVIDER='deterministic_mock' is disabled in production. "
                    "Configure 'openai', 'gemini', 'fastembed', 'sentence_transformers', or 'ollama'."
                )
            if self.LLM_PROVIDER.lower() == "deterministic_mock":
                raise RuntimeError(
                    "LLM_PROVIDER='deterministic_mock' is disabled in production. "
                    "Configure 'openai', 'gemini', 'anthropic', or 'ollama'."
                )

        if self.VECTOR_STORE_BACKEND.lower() == "local":
            raise RuntimeError(
                "VECTOR_STORE_BACKEND='local' JSON storage is not recommended in production. "
                "Configure VECTOR_STORE_BACKEND='qdrant' and QDRANT_URL."
            )


settings = Settings()

# Ensure directories exist for local dev/cache
os.makedirs(settings.DATA_DIR, exist_ok=True)
os.makedirs(settings.VECTOR_STORE_DIR, exist_ok=True)
os.makedirs(settings.CACHE_DIR, exist_ok=True)

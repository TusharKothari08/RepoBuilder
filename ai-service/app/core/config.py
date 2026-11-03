"""Configuration settings for RepoPilot AI Service."""
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional
import os

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Service Information
    APP_NAME: str = "RepoPilot AI Retrieval & Reasoning Service"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    DEBUG: bool = True

    # Storage Paths
    DATA_DIR: str = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data")
    VECTOR_STORE_DIR: str = os.path.join(DATA_DIR, "vector_stores")
    CACHE_DIR: str = os.path.join(DATA_DIR, "cache")

    # Ingestion & Chunking
    CHUNK_SIZE_LINES: int = 40
    CHUNK_OVERLAP_LINES: int = 8
    MAX_FILE_SIZE_BYTES: int = 1024 * 512  # 512 KB
    MAX_REPO_FILES: int = 1000

    # Embeddings Configuration
    # Options: "deterministic_mock", "fastembed", "sentence_transformers", "openai"
    EMBEDDING_PROVIDER: str = "deterministic_mock"
    EMBEDDING_MODEL_NAME: str = "BAAI/bge-small-en-v1.5"
    EMBEDDING_DIMENSION: int = 384
    OPENAI_API_KEY: Optional[str] = None

    # LLM Provider Configuration
    # Options: "deterministic_mock", "openai", "gemini", "anthropic", "ollama"
    LLM_PROVIDER: str = "deterministic_mock"
    LLM_MODEL_NAME: str = "gpt-4o-mini"
    GEMINI_API_KEY: Optional[str] = None
    ANTHROPIC_API_KEY: Optional[str] = None
    OLLAMA_BASE_URL: str = "http://localhost:11434"

    # Hybrid Retrieval Weights
    HYBRID_ALPHA: float = 0.65  # 0.65 dense semantic + 0.35 lexical BM25
    DEFAULT_TOP_K: int = 6
    MAX_CONTEXT_CHUNKS: int = 8

settings = Settings()

# Ensure directories exist
os.makedirs(settings.DATA_DIR, exist_ok=True)
os.makedirs(settings.VECTOR_STORE_DIR, exist_ok=True)
os.makedirs(settings.CACHE_DIR, exist_ok=True)

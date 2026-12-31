import sys
import os

# Explicit test environment (local vector store, explicit mock opt-in, strong internal key)
os.environ["ENVIRONMENT"] = "test"
os.environ["VECTOR_STORE_BACKEND"] = "local"
os.environ["EMBEDDING_PROVIDER"] = "deterministic_mock"
os.environ["LLM_PROVIDER"] = "deterministic_mock"
os.environ["ALLOW_MOCK_PROVIDERS"] = "true"
os.environ["REQUIRE_AUTH"] = "true"
os.environ["AI_SERVICE_API_KEY"] = "test-internal-service-api-key-minimum-32-chars"

# Ensure app package is in sys.path
ai_service_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ai_service_dir not in sys.path:
    sys.path.insert(0, ai_service_dir)

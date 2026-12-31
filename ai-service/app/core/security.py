"""Service-to-service authentication for RepoPilot AI FastAPI service."""
import hashlib
import hmac
import time
from fastapi import HTTPException, Request, Security, status
from fastapi.security import APIKeyHeader

from app.core.config import settings
from app.core.logging_config import get_logger

logger = get_logger("repopilot.security")

api_key_header = APIKeyHeader(name="X-Internal-API-Key", auto_error=False)


def _verify_hmac_signature(
    secret: str,
    timestamp_str: str,
    signature: str,
    method: str,
    path: str,
    body_bytes: bytes,
) -> bool:
    """Verify HMAC-SHA256 signature with replay window protection."""
    try:
        ts = int(timestamp_str)
    except (TypeError, ValueError):
        return False

    now = int(time.time())
    if abs(now - ts) > settings.AI_SERVICE_HMAC_MAX_SKEW_SECONDS:
        return False

    body_hash = hashlib.sha256(body_bytes).hexdigest()
    canonical = f"{timestamp_str}.{method.upper()}.{path}.{body_hash}".encode("utf-8")
    expected = hmac.new(secret.encode("utf-8"), canonical, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature.strip().lower())


async def verify_service_auth(
    request: Request,
    api_key: str = Security(api_key_header),
) -> str:
    """
    Validates incoming requests from trusted internal callers (e.g. Node backend / worker).

    Enforces:
    1. Constant-time comparison of `X-Internal-API-Key` against `AI_SERVICE_API_KEY`.
    2. Optional HMAC-SHA256 request signing when `AI_SERVICE_HMAC_ENABLED=true`.
    """
    if not settings.REQUIRE_AUTH:
        return "auth-disabled"

    configured_key = settings.AI_SERVICE_API_KEY
    if not configured_key:
        logger.error("AI_SERVICE_API_KEY is not configured; denying request.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Service authentication is not configured.",
        )

    if not api_key:
        logger.warning(
            "Rejected unauthenticated request",
            extra={"path": request.url.path, "client": request.client.host if request.client else "unknown"},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing X-Internal-API-Key header.",
        )

    if not hmac.compare_digest(api_key.encode("utf-8"), configured_key.encode("utf-8")):
        logger.warning(
            "Rejected request with invalid API key",
            extra={"path": request.url.path, "client": request.client.host if request.client else "unknown"},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid service authentication credentials.",
        )

    if settings.AI_SERVICE_HMAC_ENABLED:
        ts_header = request.headers.get("X-Service-Timestamp", "")
        sig_header = request.headers.get("X-Service-Signature", "")
        if not ts_header or not sig_header:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing HMAC signature headers.",
            )
        body = await request.body()
        if not _verify_hmac_signature(
            configured_key,
            ts_header,
            sig_header,
            request.method,
            request.url.path,
            body,
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid or expired HMAC request signature.",
            )

    return "authenticated-service"

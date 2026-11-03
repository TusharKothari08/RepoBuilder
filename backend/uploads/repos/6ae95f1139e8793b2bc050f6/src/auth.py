"""Authentication service module."""
import hmac
import hashlib
import time

SECRET_KEY = "synthetic-dev-jwt-secret-key-not-for-production"

def hash_password(password: str) -> str:
    """Hash password using sha256 with salt."""
    salt = "synthetic_salt_value"
    return hashlib.sha256((password + salt).encode('utf-8')).hexdigest()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify plain password against hashed password."""
    return hmac.compare_digest(hash_password(plain_password), hashed_password)

def generate_session_token(user_id: str, role: str = "developer") -> dict:
    """Generate mock user session token."""
    expires_at = int(time.time()) + 3600
    payload = f"{user_id}:{role}:{expires_at}"
    signature = hashlib.sha256((payload + SECRET_KEY).encode('utf-8')).hexdigest()
    return {
        "token": f"{payload}.{signature}",
        "expires_at": expires_at,
        "user_id": user_id,
        "role": role
    }

def validate_token(token_string: str) -> bool:
    """Validate token signature and expiration."""
    try:
        parts = token_string.split(".")
        if len(parts) != 2:
            return False
        payload, signature = parts[0], parts[1]
        expected_sig = hashlib.sha256((payload + SECRET_KEY).encode('utf-8')).hexdigest()
        if not hmac.compare_digest(expected_sig, signature):
            return False
        
        user_id, role, expires_at = payload.split(":")
        if int(expires_at) < int(time.time()):
            return False
        return True
    except Exception:
        return False

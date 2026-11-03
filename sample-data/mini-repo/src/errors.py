"""Custom application exceptions."""

class ApplicationBaseError(Exception):
    """Base exception for all application errors."""
    def __init__(self, message: str, code: str = "INTERNAL_ERROR"):
        super().__init__(message)
        self.code = code
        self.message = message

class InsufficientFundsError(ApplicationBaseError):
    def __init__(self, message: str):
        super().__init__(message, code="INSUFFICIENT_FUNDS")

class PaymentGatewayTimeoutError(ApplicationBaseError):
    def __init__(self, message: str):
        super().__init__(message, code="GATEWAY_TIMEOUT")

class InvalidCurrencyError(ApplicationBaseError):
    def __init__(self, message: str):
        super().__init__(message, code="INVALID_CURRENCY")

# Payment & Auth Microservice (Synthetic Test Repository)

This synthetic repository is designed for testing and benchmarking RepoPilot AI's indexing, hybrid retrieval, and log-investigation capabilities.

## Modules

- `src/auth.py`: Token validation, HMAC signature checks, password hashing.
- `src/payment_service.py`: Charge processing, currency validation, balance deduction, refund handling.
- `src/database.py`: In-memory thread-safe mock storage for transactions and customer accounts.
- `src/errors.py`: Custom application exceptions (`InsufficientFundsError`, `PaymentGatewayTimeoutError`, `InvalidCurrencyError`).
- `config.json`: System configuration parameters.

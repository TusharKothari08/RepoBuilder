# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |

## Reporting a Vulnerability

RepoPilot AI takes security seriously. If you discover a security vulnerability within the codebase:

1. **Do not disclose the vulnerability publicly.**
2. Send an email to the repository maintainers with:
   * Description of the vulnerability
   * Steps to reproduce or proof-of-concept
   * Potential impact assessment
3. You will receive an acknowledgment within 48 hours.
4. Maintainers will coordinate an expedited security patch and release advisory.

## Security Controls Implemented
* **Zip Slip Mitigation**: Validated canonical target paths on archive extraction preventing path traversal.
* **Tenant Isolation**: Multi-tenant repository access guard enforcing user ownership on every API request.
* **Automatic Secret Redaction**: High-entropy token and API key sanitization before log processing.
* **Rate Limiting**: IP-based sliding window rate limiter on ingestion and query endpoints.

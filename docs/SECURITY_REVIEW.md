# RepoPilot AI — Security Architecture & Safeguards Review

This document outlines the security architecture, threat model, and defense-in-depth safeguards implemented throughout RepoPilot AI.

---

## 1. Threat Matrix & Defense Mechanisms

| Threat | Impact | Implemented Safeguard |
|---|---|---|
| **Zip Slip (Archive Path Traversal)** | Overwriting host system binaries | Archive entries are sanitized; `path.resolve(target).startsWith(destinationDir)` verified before extraction. |
| **Path Traversal on File Reader** | Reading `/etc/passwd` or system files | `normalizedPath.replace(/^(\.\.(\/\|\$\))+/, '')` and directory containment check in `RepoController.getFileContent`. |
| **Tenant Data Cross-Contamination** | User A queries User B's private repo | `repoAccessGuard` middleware checks `repo.userId === req.user.id` on every protected route. |
| **Credential / Token Leakage in Logs** | Exposing JWTs or passwords | `redact_secrets` regex scrubs Bearer tokens, passwords, and API keys prior to vector storage or AI analysis. |
| **Prompt Injection / Jailbreaking** | Repository files overriding system rules | Code chunks are enclosed in structured context blocks with strict system constraints. |
| **Denial of Service (Resource Exhaustion)** | Oversized repo or endless request loop | File size limits (512 KB per file), log limits (5 MB max), and sliding-window rate limiters (Express middleware). |
| **Arbitrary Code Execution** | Imported malicious code executing on server | Code is parsed strictly as passive text data; no scripts or compilers from imported repos are ever executed. |

---

## 2. Authentication & Authorization Boundaries

1. **Password Hashing**: Bcrypt with salt rounds = 10. Passwords are never stored or logged in plaintext.
2. **Stateless JWT Validation**: Tokens signed with high-entropy 256-bit secret, verified on every API request.
3. **Project Authorization (`repoAccessGuard`)**: Never relies on UI hiding. Enforces that `Repository.userId` matches the authenticated token payload.

---

## 3. Zip Slip Prevention Deep Dive

When extracting zip archives from untrusted GitHub repositories:
```typescript
const resolvedTarget = path.resolve(destinationDir, relativePath);
if (!resolvedTarget.startsWith(path.resolve(destinationDir))) {
  throw new Error(`Security Violation: Zip Slip path traversal attempted in entry '${entry.entryName}'`);
}
```
Any entry attempting relative directory traversal (e.g., `../../../../etc/shadow`) triggers an immediate security abort.

---

## 4. Log Secret Redaction

Before application logs are ingested or stored:
```python
SECRET_PATTERNS = [
    re.compile(r'(?i)(bearer\s+)[a-zA-Z0-9_\-\.]{15,}'),
    re.compile(r'(?i)(password\s*[:=]\s*)[^\s,]+'),
    re.compile(r'(?i)(api[_-]?key\s*[:=]\s*)[^\s,]+'),
    re.compile(r'(?i)(secret\s*[:=]\s*)[^\s,]+')
]
```
Sensitive credentials are automatically replaced with `[REDACTED]` tokens.

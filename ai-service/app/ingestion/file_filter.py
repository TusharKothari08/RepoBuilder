"""File filtering and language identification utilities."""
import os
import mimetypes
from typing import Optional, Tuple

IGNORED_DIRECTORIES = {
    ".git", ".svn", ".hg", "node_modules", "vendor", "__pycache__", 
    ".venv", "venv", "env", ".idea", ".vscode", "dist", "build", 
    "out", "target", ".next", ".nuxt", "coverage", ".pytest_cache"
}

IGNORED_EXTENSIONS = {
    # Binaries, archives, executables
    ".exe", ".dll", ".so", ".dylib", ".bin", ".zip", ".tar", ".gz", ".7z", ".rar",
    # Media
    ".png", ".jpg", ".jpeg", ".gif", ".ico", ".svg", ".mp4", ".mp3", ".wav", ".webp",
    # Fonts
    ".woff", ".woff2", ".ttf", ".eot",
    # Documents
    ".pdf", ".doc", ".docx", ".xls", ".xlsx",
    # Lockfiles and minified files
    ".lock", ".min.js", ".min.css", ".map"
}

IGNORED_FILENAMES = {
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "poetry.lock", "Cargo.lock",
    ".DS_Store", "Thumbs.db", ".env", ".env.local", ".env.production", "id_rsa", "id_rsa.pub"
}

EXTENSION_TO_LANGUAGE = {
    ".py": "python",
    ".js": "javascript",
    ".jsx": "javascript",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".java": "java",
    ".go": "go",
    ".rs": "rust",
    ".cpp": "cpp",
    ".c": "c",
    ".h": "c",
    ".hpp": "cpp",
    ".cs": "csharp",
    ".php": "php",
    ".rb": "ruby",
    ".swift": "swift",
    ".kt": "kotlin",
    ".scala": "scala",
    ".sql": "sql",
    ".html": "html",
    ".css": "css",
    ".scss": "scss",
    ".json": "json",
    ".yaml": "yaml",
    ".yml": "yaml",
    ".md": "markdown",
    ".sh": "bash",
    ".bash": "bash",
    ".ps1": "powershell",
    ".dockerfile": "dockerfile"
}

def is_text_file(content_bytes: bytes) -> bool:
    """Check if content contains null bytes (indicator of binary files)."""
    return b'\x00' not in content_bytes[:1024]

def is_file_eligible(file_path: str, file_size_bytes: int = 0, max_size_bytes: int = 512 * 1024) -> Tuple[bool, str]:
    """
    Check if a file should be indexed.
    Returns (eligible: bool, reason: str).
    """
    normalized_path = file_path.replace("\\", "/")
    parts = normalized_path.split("/")
    filename = parts[-1]

    # Check directory ignore
    for part in parts[:-1]:
        if part in IGNORED_DIRECTORIES or part.startswith("."):
            return False, f"Directory '{part}' is ignored"

    # Check filename ignore
    if filename in IGNORED_FILENAMES:
        return False, f"File '{filename}' is ignored by rule"

    # Check hidden files
    if filename.startswith(".") and not filename.startswith(".docker"):
        return False, f"Hidden file '{filename}' is ignored"

    # Check extension ignore
    _, ext = os.path.splitext(filename.lower())
    if ext in IGNORED_EXTENSIONS:
        return False, f"Extension '{ext}' is ignored"

    # Check file size
    if file_size_bytes > max_size_bytes:
        return False, f"File size ({file_size_bytes} bytes) exceeds limit ({max_size_bytes} bytes)"

    return True, "Eligible"

def detect_language(file_path: str) -> str:
    """Detect programming or markup language from file path."""
    filename = os.path.basename(file_path).lower()
    if filename == "dockerfile":
        return "dockerfile"
    if filename in ["makefile", "gnumakefile"]:
        return "makefile"

    _, ext = os.path.splitext(filename)
    return EXTENSION_TO_LANGUAGE.get(ext, "text")

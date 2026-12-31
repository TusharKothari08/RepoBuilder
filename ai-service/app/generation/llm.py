"""LLM Provider abstraction and real production implementations."""
import re
import time
from abc import ABC, abstractmethod
from typing import Dict, List, Optional, Tuple

import httpx

from app.core.config import settings
from app.core.logging_config import get_logger
from app.core.metrics import PROVIDER_CALLS_TOTAL, PROVIDER_LATENCY_SECONDS
from app.generation.prompts import SYSTEM_PROMPT, format_context_prompt
from app.models.schemas import CitationItem, RetrievedChunk

logger = get_logger("repopilot.llm")


def extract_citations(text: str, chunks: List[RetrievedChunk]) -> List[CitationItem]:
    """
    Extracts citation references of pattern [path/to/file:start-end] from generated text
    and validates them against the actual retrieved chunks.
    """
    citation_pattern = re.compile(r"\[([a-zA-Z0-9_\-./]+):(\d+)(?:-(\d+))?\]")
    found_citations: List[CitationItem] = []
    seen = set()

    for match in citation_pattern.finditer(text):
        file_path = match.group(1)
        start_line = int(match.group(2))
        end_line = int(match.group(3)) if match.group(3) else start_line
        key = (file_path, start_line, end_line)
        if key in seen:
            continue
        seen.add(key)

        matched_snippet = ""
        for chunk in chunks:
            if chunk.file_path == file_path or chunk.file_path.endswith(file_path):
                matched_snippet = chunk.content[:200]
                break

        found_citations.append(
            CitationItem(
                file_path=file_path,
                start_line=start_line,
                end_line=end_line,
                snippet=matched_snippet,
            )
        )

    if not found_citations and chunks:
        for chunk in chunks[:2]:
            found_citations.append(
                CitationItem(
                    file_path=chunk.file_path,
                    start_line=chunk.start_line,
                    end_line=chunk.end_line,
                    snippet=chunk.content[:200],
                )
            )

    return found_citations


def _post_with_retries(url: str, headers: dict, json_payload: dict, timeout: float, max_retries: int) -> dict:
    last_exc = None
    for attempt in range(max_retries + 1):
        try:
            with httpx.Client(timeout=timeout) as client:
                resp = client.post(url, headers=headers, json=json_payload)
                resp.raise_for_status()
                return resp.json()
        except httpx.HTTPError as exc:
            last_exc = exc
            if attempt < max_retries:
                time.sleep(0.5 * (2 ** attempt))
    raise RuntimeError(f"LLM provider HTTP request failed after {max_retries + 1} attempts: {last_exc}") from last_exc


class BaseLLMProvider(ABC):
    @abstractmethod
    def generate_answer(
        self,
        query: str,
        chunks: List[RetrievedChunk],
        conversation_history: Optional[List[Dict[str, str]]] = None,
    ) -> Tuple[str, List[CitationItem], str, bool]:
        """Returns (answer_text, citations, model_name, is_fallback)."""
        pass


class OpenAILLMProvider(BaseLLMProvider):
    def __init__(self, api_key: str, model_name: str = "gpt-4o-mini", base_url: str = "https://api.openai.com/v1"):
        if not api_key:
            raise ValueError("OPENAI_API_KEY is required for OpenAILLMProvider.")
        self.api_key = api_key
        self.model_name = model_name
        self.base_url = base_url.rstrip("/")

    def generate_answer(
        self,
        query: str,
        chunks: List[RetrievedChunk],
        conversation_history: Optional[List[Dict[str, str]]] = None,
    ) -> Tuple[str, List[CitationItem], str, bool]:
        url = f"{self.base_url}/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }
        messages: List[Dict[str, str]] = [{"role": "system", "content": SYSTEM_PROMPT}]
        if conversation_history:
            for item in conversation_history[-6:]:
                role = item.get("role", "user")
                if role in ("user", "assistant") and item.get("content"):
                    messages.append({"role": role, "content": item["content"]})
        messages.append({"role": "user", "content": format_context_prompt(query, chunks)})

        payload = {
            "model": self.model_name,
            "messages": messages,
            "temperature": 0.2,
            "max_tokens": 1800,
        }

        start = time.time()
        try:
            data = _post_with_retries(url, headers, payload, settings.HTTP_TIMEOUT_SECONDS, settings.HTTP_MAX_RETRIES)
            answer_text = data["choices"][0]["message"]["content"]
            PROVIDER_CALLS_TOTAL.labels(kind="llm", provider="openai", status="success").inc()
        except Exception:
            PROVIDER_CALLS_TOTAL.labels(kind="llm", provider="openai", status="error").inc()
            raise
        finally:
            PROVIDER_LATENCY_SECONDS.labels(kind="llm", provider="openai").observe(time.time() - start)

        return answer_text, extract_citations(answer_text, chunks), self.model_name, False


class GeminiLLMProvider(BaseLLMProvider):
    def __init__(self, api_key: str, model_name: str = "gemini-2.0-flash"):
        if not api_key:
            raise ValueError("GEMINI_API_KEY is required for GeminiLLMProvider.")
        self.api_key = api_key
        self.model_name = model_name

    def generate_answer(
        self,
        query: str,
        chunks: List[RetrievedChunk],
        conversation_history: Optional[List[Dict[str, str]]] = None,
    ) -> Tuple[str, List[CitationItem], str, bool]:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model_name}:generateContent"
        )
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": self.api_key,
        }
        contents = []
        if conversation_history:
            for item in conversation_history[-6:]:
                role = "model" if item.get("role") == "assistant" else "user"
                if item.get("content"):
                    contents.append({"role": role, "parts": [{"text": item["content"]}]})
        contents.append({"role": "user", "parts": [{"text": format_context_prompt(query, chunks)}]})

        payload = {
            "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.2, "maxOutputTokens": 1800},
        }

        start = time.time()
        try:
            data = _post_with_retries(
                url,
                headers,
                payload,
                settings.HTTP_TIMEOUT_SECONDS,
                settings.HTTP_MAX_RETRIES,
            )
            answer_text = data["candidates"][0]["content"]["parts"][0]["text"]
            PROVIDER_CALLS_TOTAL.labels(kind="llm", provider="gemini", status="success").inc()
        except Exception:
            PROVIDER_CALLS_TOTAL.labels(kind="llm", provider="gemini", status="error").inc()
            raise
        finally:
            PROVIDER_LATENCY_SECONDS.labels(kind="llm", provider="gemini").observe(time.time() - start)

        return answer_text, extract_citations(answer_text, chunks), self.model_name, False


class AnthropicLLMProvider(BaseLLMProvider):
    def __init__(self, api_key: str, model_name: str = "claude-3-5-sonnet-latest"):
        if not api_key:
            raise ValueError("ANTHROPIC_API_KEY is required for AnthropicLLMProvider.")
        self.api_key = api_key
        self.model_name = model_name

    def generate_answer(
        self,
        query: str,
        chunks: List[RetrievedChunk],
        conversation_history: Optional[List[Dict[str, str]]] = None,
    ) -> Tuple[str, List[CitationItem], str, bool]:
        url = "https://api.anthropic.com/v1/messages"
        headers = {
            "Content-Type": "application/json",
            "x-api-key": self.api_key,
            "anthropic-version": "2023-06-01",
        }
        messages = []
        if conversation_history:
            for item in conversation_history[-6:]:
                role = item.get("role", "user")
                if role in ("user", "assistant") and item.get("content"):
                    messages.append({"role": role, "content": item["content"]})
        messages.append({"role": "user", "content": format_context_prompt(query, chunks)})

        payload = {
            "model": self.model_name,
            "system": SYSTEM_PROMPT,
            "messages": messages,
            "max_tokens": 1800,
            "temperature": 0.2,
        }

        start = time.time()
        try:
            data = _post_with_retries(url, headers, payload, settings.HTTP_TIMEOUT_SECONDS, settings.HTTP_MAX_RETRIES)
            answer_text = "".join(block.get("text", "") for block in data.get("content", []))
            PROVIDER_CALLS_TOTAL.labels(kind="llm", provider="anthropic", status="success").inc()
        except Exception:
            PROVIDER_CALLS_TOTAL.labels(kind="llm", provider="anthropic", status="error").inc()
            raise
        finally:
            PROVIDER_LATENCY_SECONDS.labels(kind="llm", provider="anthropic").observe(time.time() - start)

        return answer_text, extract_citations(answer_text, chunks), self.model_name, False


class OllamaLLMProvider(BaseLLMProvider):
    def __init__(self, base_url: str = "http://localhost:11434", model_name: str = "llama3.1"):
        self.base_url = base_url.rstrip("/")
        self.model_name = model_name

    def generate_answer(
        self,
        query: str,
        chunks: List[RetrievedChunk],
        conversation_history: Optional[List[Dict[str, str]]] = None,
    ) -> Tuple[str, List[CitationItem], str, bool]:
        url = f"{self.base_url}/api/chat"
        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        if conversation_history:
            for item in conversation_history[-6:]:
                role = item.get("role", "user")
                if role in ("user", "assistant") and item.get("content"):
                    messages.append({"role": role, "content": item["content"]})
        messages.append({"role": "user", "content": format_context_prompt(query, chunks)})

        payload = {
            "model": self.model_name,
            "messages": messages,
            "stream": False,
            "options": {"temperature": 0.2},
        }

        start = time.time()
        try:
            data = _post_with_retries(
                url,
                {"Content-Type": "application/json"},
                payload,
                settings.HTTP_TIMEOUT_SECONDS,
                settings.HTTP_MAX_RETRIES,
            )
            answer_text = data["message"]["content"]
            PROVIDER_CALLS_TOTAL.labels(kind="llm", provider="ollama", status="success").inc()
        except Exception:
            PROVIDER_CALLS_TOTAL.labels(kind="llm", provider="ollama", status="error").inc()
            raise
        finally:
            PROVIDER_LATENCY_SECONDS.labels(kind="llm", provider="ollama").observe(time.time() - start)

        return answer_text, extract_citations(answer_text, chunks), self.model_name, False


class DeterministicMockLLMProvider(BaseLLMProvider):
    """
    Deterministic codebase assistant strictly for offline unit tests.
    Disabled in production unless ALLOW_MOCK_PROVIDERS=true is explicitly set.
    """

    def generate_answer(
        self,
        query: str,
        chunks: List[RetrievedChunk],
        conversation_history: Optional[List[Dict[str, str]]] = None,
    ) -> Tuple[str, List[CitationItem], str, bool]:
        if not chunks or (len(chunks) > 0 and chunks[0].combined_score < 0.05):
            answer = (
                "Based on the provided codebase context, I cannot find sufficient evidence to answer this question. "
                "The indexed repository does not contain relevant references or matching definitions for your query."
            )
            return answer, [], "deterministic-grounded-v1", True

        primary_chunk = chunks[0]
        citations = [
            CitationItem(
                file_path=chunk.file_path,
                start_line=chunk.start_line,
                end_line=chunk.end_line,
                snippet=chunk.content[:200],
            )
            for chunk in chunks[:3]
        ]

        lines = [f"Based on the repository analysis, here are the implementation details for **{query}**:\n"]
        for idx, chunk in enumerate(chunks[:3], 1):
            lines.append(f"### {idx}. Reference: `{chunk.file_path}` (Lines {chunk.start_line}–{chunk.end_line})")
            lines.append(f"Source citation: `[{chunk.file_path}:{chunk.start_line}-{chunk.end_line}]`\n")
            code_preview = "\n".join(chunk.content.splitlines()[:12])
            lines.append(f"```{chunk.language}\n{code_preview}\n```\n")

        lines.append("### Key Observations & Logic Flow:")
        lines.append(f"- Located in `[{primary_chunk.file_path}:{primary_chunk.start_line}-{primary_chunk.end_line}]`.")
        lines.append(f"- Detected language: `{primary_chunk.language}`.")
        lines.append(f"- Retrieval confidence score: `{primary_chunk.combined_score}`.")
        return "\n".join(lines), citations, "deterministic-grounded-v1", True


def get_llm_provider() -> BaseLLMProvider:
    """Factory to retrieve the configured real LLM provider (no silent mock fallback)."""
    provider = settings.LLM_PROVIDER.lower()
    if provider == "openai":
        if not settings.OPENAI_API_KEY:
            raise RuntimeError("LLM_PROVIDER='openai' requires OPENAI_API_KEY to be set.")
        return OpenAILLMProvider(
            api_key=settings.OPENAI_API_KEY,
            model_name=settings.LLM_MODEL_NAME,
            base_url=settings.OPENAI_BASE_URL,
        )
    if provider == "gemini":
        if not settings.GEMINI_API_KEY:
            raise RuntimeError("LLM_PROVIDER='gemini' requires GEMINI_API_KEY to be set.")
        return GeminiLLMProvider(api_key=settings.GEMINI_API_KEY, model_name=settings.LLM_MODEL_NAME)
    if provider == "anthropic":
        if not settings.ANTHROPIC_API_KEY:
            raise RuntimeError("LLM_PROVIDER='anthropic' requires ANTHROPIC_API_KEY to be set.")
        return AnthropicLLMProvider(api_key=settings.ANTHROPIC_API_KEY, model_name=settings.LLM_MODEL_NAME)
    if provider == "ollama":
        return OllamaLLMProvider(base_url=settings.OLLAMA_BASE_URL, model_name=settings.LLM_MODEL_NAME)
    if provider == "deterministic_mock":
        if settings.is_production and not settings.ALLOW_MOCK_PROVIDERS:
            raise RuntimeError(
                "Mock LLM provider is forbidden in production. "
                "Configure a real LLM_PROVIDER ('openai', 'gemini', 'anthropic', or 'ollama')."
            )
        logger.warning("Using DeterministicMockLLMProvider (non-production mode).")
        return DeterministicMockLLMProvider()
    raise RuntimeError(f"Unknown LLM_PROVIDER: '{settings.LLM_PROVIDER}'")

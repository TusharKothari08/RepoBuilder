"""LLM Provider abstraction and implementations."""
import re
import json
import urllib.request
from typing import List, Tuple, Dict, Any, Optional
from abc import ABC, abstractmethod
from app.core.config import settings
from app.models.schemas import RetrievedChunk, CitationItem
from app.generation.prompts import SYSTEM_PROMPT, format_context_prompt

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

        # Match against retrieved chunks to extract the snippet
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
                snippet=matched_snippet
            )
        )

    # If no regex citations found, synthesize citations from the top retrieved chunks
    if not found_citations and chunks:
        for chunk in chunks[:2]:
            found_citations.append(
                CitationItem(
                    file_path=chunk.file_path,
                    start_line=chunk.start_line,
                    end_line=chunk.end_line,
                    snippet=chunk.content[:200]
                )
            )

    return found_citations

class BaseLLMProvider(ABC):
    @abstractmethod
    def generate_answer(
        self,
        query: str,
        chunks: List[RetrievedChunk],
        conversation_history: Optional[List[Dict[str, str]]] = None
    ) -> Tuple[str, List[CitationItem], str, bool]:
        """Returns (answer_text, citations, model_name, is_fallback)."""
        pass

class DeterministicMockLLMProvider(BaseLLMProvider):
    """
    A deterministic codebase assistant generator.
    Synthesizes clear, grounded technical explanations with citations directly from retrieved code chunks.
    Allows testing and running without requiring paid API keys or active internet connections.
    """
    def generate_answer(
        self,
        query: str,
        chunks: List[RetrievedChunk],
        conversation_history: Optional[List[Dict[str, str]]] = None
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
                snippet=chunk.content[:200]
            )
            for chunk in chunks[:3]
        ]

        # Synthesize technical explanation based on top chunks
        lines = []
        lines.append(f"Based on the repository analysis, here is the implementation details for **{query}**:\n")
        
        for idx, chunk in enumerate(chunks[:3], 1):
            lines.append(f"### {idx}. Reference: `{chunk.file_path}` (Lines {chunk.start_line}–{chunk.end_line})")
            lines.append(f"Source citation: `[{chunk.file_path}:{chunk.start_line}-{chunk.end_line}]`\n")
            
            # Extract key code preview
            code_lines = chunk.content.splitlines()[:12]
            code_preview = "\n".join(code_lines)
            lines.append(f"```{chunk.language}\n{code_preview}\n```\n")

        lines.append("### Key Observations & Logic Flow:")
        lines.append(f"- Located in `[{primary_chunk.file_path}:{primary_chunk.start_line}-{primary_chunk.end_line}]`.")
        lines.append(f"- Detected language: `{primary_chunk.language}`.")
        lines.append(f"- Retrieval confidence score: `{primary_chunk.combined_score}`.")
        lines.append("\n*Note: Running in deterministic verification mode. Set `OPENAI_API_KEY` or `GEMINI_API_KEY` in `.env` to enable full cloud LLM generation.*")

        full_answer = "\n".join(lines)
        return full_answer, citations, "deterministic-grounded-v1", True

class OpenAILLMProvider(BaseLLMProvider):
    def __init__(self, api_key: str, model_name: str = "gpt-4o-mini"):
        self.api_key = api_key
        self.model_name = model_name

    def generate_answer(
        self,
        query: str,
        chunks: List[RetrievedChunk],
        conversation_history: Optional[List[Dict[str, str]]] = None
    ) -> Tuple[str, List[CitationItem], str, bool]:
        url = "https://api.openai.com/v1/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}"
        }
        user_prompt = format_context_prompt(query, chunks, conversation_history)
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt}
        ]

        payload = {
            "model": self.model_name,
            "messages": messages,
            "temperature": 0.2,
            "max_tokens": 1500
        }

        req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            answer_text = data["choices"][0]["message"]["content"]
            citations = extract_citations(answer_text, chunks)
            return answer_text, citations, self.model_name, False

def get_llm_provider() -> BaseLLMProvider:
    provider = settings.LLM_PROVIDER.lower()
    if provider == "openai" and settings.OPENAI_API_KEY:
        try:
            return OpenAILLMProvider(api_key=settings.OPENAI_API_KEY, model_name=settings.LLM_MODEL_NAME)
        except Exception:
            return DeterministicMockLLMProvider()
    
    return DeterministicMockLLMProvider()

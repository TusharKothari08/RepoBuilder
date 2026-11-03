"""System prompts and prompt formatting templates for grounded codebase RAG."""
from typing import List
from app.models.schemas import RetrievedChunk

SYSTEM_PROMPT = """You are RepoPilot AI, a senior software architect and codebase reasoning assistant.
Your answers MUST be strictly grounded in the provided repository context.

Rules:
1. Only answer based on the provided code chunks. Do not hallucinate or make assumptions beyond the text.
2. For any code feature or claim, cite the source file and line range using the exact format: `[filepath:start_line-end_line]`.
3. If the provided code snippets do not contain enough evidence or context to answer the question accurately, explicitly state:
   "Based on the provided codebase context, I cannot find sufficient evidence to answer this question."
4. Format code blocks with language identifiers.
5. Provide clear, direct, and actionable explanations.
"""

def format_context_prompt(query: str, chunks: List[RetrievedChunk], conversation_history: list = None) -> str:
    """Formats retrieved code chunks into a context prompt with line numbers."""
    context_blocks = []
    for idx, chunk in enumerate(chunks, 1):
        context_blocks.append(
            f"--- [CHUNK {idx}] {chunk.file_path} (Lines {chunk.start_line}-{chunk.end_line}) ---\n"
            f"Language: {chunk.language}\n"
            f"```\n{chunk.content}\n```\n"
        )

    context_str = "\n".join(context_blocks)
    
    prompt = (
        f"### Codebase Context:\n\n{context_str}\n\n"
        f"### User Question:\n{query}\n\n"
        f"Provide a comprehensive, evidence-grounded answer citing exact files and line ranges."
    )
    return prompt

"""Code-aware structural chunking engine with precise line number tracking."""
import re
from typing import List, Dict, Any
from app.ingestion.file_filter import detect_language

# Regex patterns for detecting structural boundaries
STRUCTURAL_PATTERNS = {
    "python": re.compile(r"^(?:async\s+)?(?:def|class)\s+([a-zA-Z0-9_]+)", re.MULTILINE),
    "javascript": re.compile(r"^(?:export\s+)?(?:default\s+)?(?:function|class|const|let|var)\s+([a-zA-Z0-9_]+)", re.MULTILINE),
    "typescript": re.compile(r"^(?:export\s+)?(?:default\s+)?(?:function|class|interface|type|enum|const|let|var)\s+([a-zA-Z0-9_]+)", re.MULTILINE),
    "go": re.compile(r"^func\s+(?:\([^)]+\)\s+)?([a-zA-Z0-9_]+)|^type\s+([a-zA-Z0-9_]+)\s+struct", re.MULTILINE),
    "java": re.compile(r"^(?:public|protected|private|static|\s)+[\w<>\[\]]+\s+([a-zA-Z0-9_]+)\s*\(", re.MULTILINE),
    "rust": re.compile(r"^(?:pub\s+)?(?:fn|struct|enum|impl|trait)\s+([a-zA-Z0-9_]+)", re.MULTILINE),
    "cpp": re.compile(r"^(?:class|struct|namespace)\s+([a-zA-Z0-9_]+)|^\w+[\w\s*&:]+\s+([a-zA-Z0-9_]+)\s*\(", re.MULTILINE),
}

class CodeChunk:
    def __init__(
        self,
        chunk_id: str,
        repo_id: str,
        file_path: str,
        language: str,
        start_line: int,
        end_line: int,
        content: str,
        symbol_name: str = ""
    ):
        self.chunk_id = chunk_id
        self.repo_id = repo_id
        self.file_path = file_path
        self.language = language
        self.start_line = start_line
        self.end_line = end_line
        self.content = content
        self.symbol_name = symbol_name

    def to_dict(self) -> Dict[str, Any]:
        return {
            "chunk_id": self.chunk_id,
            "repo_id": self.repo_id,
            "file_path": self.file_path,
            "language": self.language,
            "start_line": self.start_line,
            "end_line": self.end_line,
            "content": self.content,
            "symbol_name": self.symbol_name
        }

def chunk_code_file(
    repo_id: str,
    file_path: str,
    content: str,
    target_chunk_lines: int = 35,
    overlap_lines: int = 7
) -> List[CodeChunk]:
    """
    Splits source code into structural or line-based chunks.
    Preserves exact 1-indexed start_line and end_line.
    """
    lines = content.splitlines()
    total_lines = len(lines)
    if total_lines == 0:
        return []

    language = detect_language(file_path)
    pattern = STRUCTURAL_PATTERNS.get(language)

    # If small file, return single chunk
    if total_lines <= target_chunk_lines:
        return [
            CodeChunk(
                chunk_id=f"{repo_id}:{file_path}:1-{total_lines}",
                repo_id=repo_id,
                file_path=file_path,
                language=language,
                start_line=1,
                end_line=total_lines,
                content="\n".join(lines),
                symbol_name="module"
            )
        ]

    chunks: List[CodeChunk] = []

    # Attempt structural chunking if pattern is present
    boundary_indices: List[int] = []
    if pattern:
        for idx, line in enumerate(lines):
            if pattern.search(line):
                boundary_indices.append(idx)

    # If structural boundaries are detected and reasonably distributed
    if len(boundary_indices) >= 2:
        for i in range(len(boundary_indices)):
            start_idx = boundary_indices[i]
            end_idx = boundary_indices[i + 1] if i + 1 < len(boundary_indices) else total_lines
            
            # If the block is too large, split it with sliding window
            block_line_count = end_idx - start_idx
            if block_line_count > target_chunk_lines * 1.8:
                sub_start = start_idx
                while sub_start < end_idx:
                    sub_end = min(sub_start + target_chunk_lines, end_idx)
                    chunk_text = "\n".join(lines[sub_start:sub_end])
                    chunks.append(
                        CodeChunk(
                            chunk_id=f"{repo_id}:{file_path}:{sub_start + 1}-{sub_end}",
                            repo_id=repo_id,
                            file_path=file_path,
                            language=language,
                            start_line=sub_start + 1,
                            end_line=sub_end,
                            content=chunk_text
                        )
                    )
                    if sub_end == end_idx:
                        break
                    sub_start += (target_chunk_lines - overlap_lines)
            else:
                chunk_text = "\n".join(lines[start_idx:end_idx])
                chunks.append(
                    CodeChunk(
                        chunk_id=f"{repo_id}:{file_path}:{start_idx + 1}-{end_idx}",
                        repo_id=repo_id,
                        file_path=file_path,
                        language=language,
                        start_line=start_idx + 1,
                        end_line=end_idx,
                        content=chunk_text
                    )
                )

        # Include header preamble if first boundary starts past line 1
        if boundary_indices[0] > 0:
            header_text = "\n".join(lines[:boundary_indices[0]])
            if header_text.strip():
                chunks.insert(
                    0,
                    CodeChunk(
                        chunk_id=f"{repo_id}:{file_path}:1-{boundary_indices[0]}",
                        repo_id=repo_id,
                        file_path=file_path,
                        language=language,
                        start_line=1,
                        end_line=boundary_indices[0],
                        content=header_text,
                        symbol_name="header"
                    )
                )

    # Fallback to sliding window chunking if no structural boundaries or failed
    if not chunks:
        step = max(1, target_chunk_lines - overlap_lines)
        for start_idx in range(0, total_lines, step):
            end_idx = min(start_idx + target_chunk_lines, total_lines)
            chunk_text = "\n".join(lines[start_idx:end_idx])
            chunks.append(
                CodeChunk(
                    chunk_id=f"{repo_id}:{file_path}:{start_idx + 1}-{end_idx}",
                    repo_id=repo_id,
                    file_path=file_path,
                    language=language,
                    start_line=start_idx + 1,
                    end_line=end_idx,
                    content=chunk_text
                )
            )
            if end_idx == total_lines:
                break

    return chunks

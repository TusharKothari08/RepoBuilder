"""Ingestion API Router."""
import os
import time
from fastapi import APIRouter, HTTPException, BackgroundTasks
from app.models.schemas import IngestRequest, IngestResponse, IngestStats
from app.ingestion.file_filter import is_file_eligible, is_text_file
from app.ingestion.chunker import chunk_code_file
from app.embeddings.provider import get_embedding_provider
from app.vectorstore.store import PersistentVectorStore
from app.core.config import settings
from app.core.metrics import INGEST_CHUNKS_TOTAL

router = APIRouter(prefix="/api/ingest", tags=["Ingestion"])

@router.post("", response_model=IngestResponse)
def ingest_repository(req: IngestRequest):
    """
    Ingests a codebase into the vector store.
    Accepts either an explicit list of files or a local repository directory path.
    """
    start_time = time.time()
    vector_store = PersistentVectorStore.get_instance()
    embedding_provider = get_embedding_provider()

    all_chunks = []
    total_files = 0
    processed_files = 0
    skipped_files = 0

    # Case A: Ingest from provided files payload
    if req.files:
        total_files = len(req.files)
        for item in req.files:
            eligible, reason = is_file_eligible(item.file_path, len(item.content.encode("utf-8")))
            if not eligible:
                skipped_files += 1
                continue

            file_chunks = chunk_code_file(
                repo_id=req.repo_id,
                file_path=item.file_path,
                content=item.content,
                target_chunk_lines=settings.CHUNK_SIZE_LINES,
                overlap_lines=settings.CHUNK_OVERLAP_LINES
            )
            for c in file_chunks:
                all_chunks.append(c.to_dict())
            processed_files += 1

    # Case B: Ingest from local repository path on disk (disabled in production unless explicitly sandboxed)
    elif req.repo_disk_path:
        if settings.is_production:
            raise HTTPException(
                status_code=403,
                detail="Direct server disk ingestion is disabled in production; supply 'files' payload.",
            )
        disk_path = os.path.abspath(req.repo_disk_path)
        if not os.path.exists(disk_path) or not os.path.isdir(disk_path):
            raise HTTPException(status_code=400, detail=f"Directory '{req.repo_disk_path}' does not exist on server")

        for root, _, filenames in os.walk(disk_path):
            for filename in filenames:
                total_files += 1
                if total_files > settings.MAX_REPO_FILES:
                    break
                abs_path = os.path.join(root, filename)
                rel_path = os.path.relpath(abs_path, disk_path).replace("\\", "/")

                file_size = os.path.getsize(abs_path)
                eligible, _ = is_file_eligible(rel_path, file_size, settings.MAX_FILE_SIZE_BYTES)
                if not eligible:
                    skipped_files += 1
                    continue

                try:
                    with open(abs_path, "rb") as f:
                        raw_bytes = f.read()
                    if not is_text_file(raw_bytes):
                        skipped_files += 1
                        continue

                    content = raw_bytes.decode("utf-8", errors="replace")
                    file_chunks = chunk_code_file(
                        repo_id=req.repo_id,
                        file_path=rel_path,
                        content=content,
                        target_chunk_lines=settings.CHUNK_SIZE_LINES,
                        overlap_lines=settings.CHUNK_OVERLAP_LINES
                    )
                    for c in file_chunks:
                        all_chunks.append(c.to_dict())
                    processed_files += 1
                except Exception:
                    skipped_files += 1
    else:
        raise HTTPException(status_code=400, detail="Must provide either 'files' list or 'repo_disk_path'")

    if not all_chunks:
        raise HTTPException(status_code=400, detail="No eligible text or code files found to index")

    # Generate embeddings
    embed_start = time.time()
    texts_to_embed = [
        f"File: {c['file_path']} Symbol: {c.get('symbol_name', '')}\n{c['content']}"
        for c in all_chunks
    ]
    vectors = embedding_provider.embed_documents(texts_to_embed)
    embed_duration = (time.time() - embed_start) * 1000

    # Save to persistent vector store
    vector_store.save_repository_index(
        repo_id=req.repo_id,
        repo_name=req.repo_name,
        chunks=all_chunks,
        vectors=vectors,
        commit_sha=req.commit_sha or "HEAD"
    )
    INGEST_CHUNKS_TOTAL.inc(len(all_chunks))

    total_duration = (time.time() - start_time) * 1000

    stats = IngestStats(
        total_files=total_files,
        processed_files=processed_files,
        skipped_files=skipped_files,
        total_chunks=len(all_chunks),
        embedding_duration_ms=round(embed_duration, 2),
        total_duration_ms=round(total_duration, 2)
    )

    return IngestResponse(
        status="SUCCESS",
        repo_id=req.repo_id,
        stats=stats,
        message=f"Successfully indexed {len(all_chunks)} chunks across {processed_files} files."
    )

@router.delete("/{repo_id}")
def delete_indexed_repo(repo_id: str):
    """Deletes index for a repository."""
    vector_store = PersistentVectorStore.get_instance()
    success = vector_store.delete_repository(repo_id)
    if not success:
        raise HTTPException(status_code=404, detail=f"Repository {repo_id} not found in vector store")
    return {"status": "SUCCESS", "message": f"Index for {repo_id} deleted"}

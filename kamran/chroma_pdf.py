"""PDF indexing: read the text, split it into chunks, embed them and save them in ChromaDB."""

import hashlib
from functools import lru_cache
from pathlib import Path

import chromadb
import pymupdf
from sentence_transformers import SentenceTransformer

CHROMA_PATH = Path(__file__).resolve().parent.parent / "chroma_db"

# One collection holds every PDF chunk; cosine distance is used for search.
collection = chromadb.PersistentClient(path=str(CHROMA_PATH)).get_or_create_collection(
    name="pdf_documents",
    configuration={"hnsw": {"space": "cosine"}},
)


def extract_pdf_text(pdf_path):
    """Return [{"text", "page_number"}] for every page that has text."""
    with pymupdf.open(pdf_path) as pdf:
        return [
            {"text": page.get_text(), "page_number": number}
            for number, page in enumerate(pdf, start=1)
            if page.get_text().strip()
        ]


def split_text_into_chunks(text, chunk_size=800, overlap=150):
    """Split text into ~800-character chunks that end at a sentence or word and overlap a little."""
    text = " ".join(text.split())  # Join PDF line breaks into normal sentences.
    chunks = []
    start = 0
    while start < len(text):
        end = min(start + chunk_size, len(text))
        if end < len(text):  # Not the last chunk: never cut mid-word.
            cut = text.rfind(". ", start, end)
            if cut <= start + chunk_size // 2:  # No sentence end late enough: use the last space.
                cut = text.rfind(" ", start, end)
            if cut > start:
                end = cut + 1
        chunks.append(text[start:end].strip())
        if end >= len(text):
            break
        next_start = max(end - overlap, start + 1)
        space = text.find(" ", next_start, end)  # Start the next chunk at a whole word.
        start = space + 1 if space != -1 else next_start
    return [chunk for chunk in chunks if chunk]


@lru_cache(maxsize=1)
def _model():
    return SentenceTransformer("all-MiniLM-L6-v2")


def generate_embeddings(chunks):
    return _model().encode(chunks).tolist()


def process_pdf(pdf_path):
    """Index one PDF. Re-uploading a file with the same name replaces its old chunks."""
    chunks, pages = [], []
    for page in extract_pdf_text(pdf_path):
        for chunk in split_text_into_chunks(page["text"]):
            chunks.append(chunk)
            pages.append(page["page_number"])
    if not chunks:
        raise ValueError("No extractable text found in this PDF.")

    file_name = Path(pdf_path).name
    file_hash = hashlib.sha256(Path(pdf_path).read_bytes()).hexdigest()
    collection.delete(where={"source": file_name})
    collection.upsert(
        ids=[f"{file_hash}_{i}" for i in range(len(chunks))],
        documents=chunks,
        embeddings=generate_embeddings(chunks),
        metadatas=[{"source": file_name, "page": page} for page in pages],
    )
    return len(chunks)


if __name__ == "__main__":
    text = "One two three. " * 200
    parts = split_text_into_chunks(text)
    assert all(len(p) <= 800 for p in parts) and all(p.endswith(".") for p in parts[:-1])
    print("chunking OK,", len(parts), "chunks")

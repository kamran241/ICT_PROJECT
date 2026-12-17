"""PDF indexing: read the text, split it into chunks, embed them and save them in ChromaDB.

This file is RAG steps 1 and 2 ("Cut" and "Save"):
  1. Read the text of every page of the PDF.
  2. Cut that text into small pieces ("chunks") of 140 words.
  3. Turn every chunk into a list of numbers ("embedding") that describes its meaning.
  4. Save the chunks, their numbers and their page numbers in ChromaDB (our database).
"""

import hashlib  # Makes a unique "fingerprint" (hash) of the PDF file, used to give chunks unique ids.
from functools import lru_cache  # Remembers a function's result, so the AI model is loaded only once.
from pathlib import Path  # Easy and safe way to work with file and folder paths.

import chromadb  # ChromaDB: the database that stores chunks and finds them by meaning.
import pymupdf  # PyMuPDF: the library that opens PDF files and reads their text.
from sentence_transformers import SentenceTransformer  # Loads the model that turns text into numbers.

# The folder where ChromaDB keeps its files: "chroma_db", next to the "kamran" folder.
# __file__ = this file, .resolve() = full path, .parent.parent = go up two folders (to the project).
CHROMA_PATH = Path(__file__).resolve().parent.parent / "chroma_db"

# One collection holds every PDF chunk; cosine distance is used for search.
# A "collection" is like a table in the database. We open it (or create it the first time).
# PersistentClient = the data is saved on disk, so it is still there after a restart.
collection = chromadb.PersistentClient(path=str(CHROMA_PATH)).get_or_create_collection(
    name="pdf_documents",  # The name of our collection.
    # "cosine" = compare two chunks by the angle between their number lists:
    # 0 means the same meaning, 1 means unrelated. "hnsw" is the fast search method ChromaDB uses.
    configuration={"hnsw": {"space": "cosine"}},
)


def extract_pdf_text(pdf_path):
    """Return [{"text", "page_number"}] for every page that has text."""
    pages = []  # Start with an empty list.

    # Open the PDF. "with" closes the file again at the end.
    with pymupdf.open(pdf_path) as pdf:
        # Take the pages one by one, counting from 1.
        for number, page in enumerate(pdf, start=1):
            text = page.get_text()  # Read all the text on this page.

            # Save the page only if it has text (skip empty pages).
            if text.strip():
                pages.append({"text": text, "page_number": number})

    return pages  # Give back the full list.


def split_text_into_chunks(text, chunk_size=140, overlap=25):
    """Split text into pieces of 140 words. Each piece shares 25 words with the next one."""
    words = text.split()  # Turn the text into a list of words (this also removes line breaks).
    chunks = []  # The finished pieces go in this list.

    # Move forward 115 words each time (140 - 25), so neighbouring pieces overlap by 25 words.
    for start in range(0, len(words), chunk_size - overlap):
        piece = words[start:start + chunk_size]  # Take the next 140 words.
        chunks.append(" ".join(piece))  # Join the words back into normal text and save the piece.

    return chunks  # Give back the full list.


@lru_cache(maxsize=1)  # Load the model only the first time; after that, reuse it (loading is slow).
def _model():
    # all-MiniLM-L6-v2: a small, free AI model that turns a sentence into 384 numbers.
    # Sentences with a similar meaning get similar numbers.
    return SentenceTransformer("all-MiniLM-L6-v2")


def generate_embeddings(chunks):
    # encode() turns every chunk into its list of numbers ("embedding").
    # .tolist() changes the result into normal Python lists, which ChromaDB accepts.
    return _model().encode(chunks).tolist()


def process_pdf(pdf_path):
    """Index one PDF. The old PDF is removed first, so the database only ever holds the newest upload."""
    chunks, pages = [], []  # Two lists side by side: each chunk and the page it came from.
    for page in extract_pdf_text(pdf_path):  # For every page that has text...
        for chunk in split_text_into_chunks(page["text"]):  # ...cut it into pieces...
            chunks.append(chunk)  # ...remember the piece...
            pages.append(page["page_number"])  # ...and remember its page number.
    if not chunks:  # No text at all (for example a scanned PDF): stop with a clear message.
        raise ValueError("No extractable text found in this PDF.")

    file_name = Path(pdf_path).name  # Just the file name, for example "notes.pdf".
    # A fingerprint of the file's bytes. The same file always gives the same fingerprint.
    file_hash = hashlib.sha256(Path(pdf_path).read_bytes()).hexdigest()
    # Empty the database: delete every old chunk, so only this new PDF is kept.
    # This happens only after the new PDF passed the check above, so a bad file never wipes the old one.
    old_ids = collection.get(include=[])["ids"]  # The ids of all chunks saved so far (no text, just ids).
    if old_ids:  # Nothing to delete the very first time.
        collection.delete(ids=old_ids)
    # Save everything in ChromaDB. "upsert" = insert, or update if the id already exists.
    collection.upsert(
        ids=[f"{file_hash}_{i}" for i in range(len(chunks))],  # Unique id per chunk: fingerprint_0, _1, ...
        documents=chunks,  # The text of each chunk.
        embeddings=generate_embeddings(chunks),  # The meaning-numbers of each chunk.
        metadatas=[{"source": file_name, "page": page} for page in pages],  # File name and page, per chunk.
    )
    return len(chunks)  # Tell the caller how many pieces were saved.


# Quick self-check, run with: python -m kamran.chroma_pdf
# It cuts a test text of 300 words and checks the size of the pieces and the overlap.
if __name__ == "__main__":
    words = [f"word{i}" for i in range(300)]  # A test text: word0 word1 word2 ...
    parts = [chunk.split() for chunk in split_text_into_chunks(" ".join(words))]
    assert all(len(part) <= 140 for part in parts)  # No piece is longer than 140 words.
    assert parts[0][-25:] == parts[1][:25]  # The last 25 words come back in the next piece.
    assert parts[-1][-1] == words[-1]  # The end of the text is not lost.
    print("chunking OK,", len(parts), "chunks")

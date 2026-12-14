"""PDF indexing: read the text, split it into chunks, embed them and save them in ChromaDB.

This file is RAG steps 1 and 2 ("Cut" and "Save"):
  1. Read the text of every page of the PDF.
  2. Cut that text into small pieces ("chunks") of about 800 characters.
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
    # Open the PDF. "with" makes sure the file is closed again at the end.
    with pymupdf.open(pdf_path) as pdf:
        # Build a list with one small dictionary per page: its text and its page number.
        return [
            {"text": page.get_text(), "page_number": number}  # get_text() reads all text on the page.
            for number, page in enumerate(pdf, start=1)  # Go through the pages, counting from 1 (not 0).
            if page.get_text().strip()  # Skip empty pages (for example a scanned photo with no text).
        ]


def split_text_into_chunks(text, chunk_size=800, overlap=150):
    """Split text into ~800-character chunks that end at a sentence or word and overlap a little."""
    # PDFs break lines in the middle of sentences. split() cuts the text at every space or line break,
    # and " ".join(...) glues the words back together with single spaces: one long, clean line.
    text = " ".join(text.split())
    chunks = []  # The finished pieces go in this list.
    start = 0  # Where the current piece begins (a position in the text).
    while start < len(text):  # Keep going until we reach the end of the text.
        # The piece ends 800 characters later, or at the end of the text if that comes first.
        end = min(start + chunk_size, len(text))
        if end < len(text):  # Not the last chunk: never cut mid-word.
            # Look backwards from "end" for the last ". " (the end of a sentence).
            cut = text.rfind(". ", start, end)
            # If the sentence end is in the first half, the piece would be too short:
            # cut at the last space instead (the end of a word).
            if cut <= start + chunk_size // 2:
                cut = text.rfind(" ", start, end)
            if cut > start:  # Only use the cut if we found one inside this piece.
                end = cut + 1  # +1 keeps the full stop (or space) in this piece.
        chunks.append(text[start:end].strip())  # Save the piece, without spaces at its ends.
        if end >= len(text):  # That was the last piece: stop.
            break
        # The next piece starts 150 characters BEFORE this one ended (the "overlap"),
        # so a sentence cut between two pieces is still complete in one of them.
        # max(..., start + 1) makes sure we always move forward and never loop forever.
        next_start = max(end - overlap, start + 1)
        space = text.find(" ", next_start, end)  # Start the next chunk at a whole word.
        start = space + 1 if space != -1 else next_start  # -1 means "no space found".
    return [chunk for chunk in chunks if chunk]  # Return the pieces, leaving out any empty ones.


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
# It cuts a test text and checks that no piece is longer than 800 characters
# and that every piece (except the last) ends at the end of a sentence.
if __name__ == "__main__":
    text = "One two three. " * 200  # A test text: the same sentence 200 times.
    parts = split_text_into_chunks(text)
    assert all(len(p) <= 800 for p in parts) and all(p.endswith(".") for p in parts[:-1])
    print("chunking OK,", len(parts), "chunks")

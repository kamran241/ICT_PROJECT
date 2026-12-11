"""Retrieval: find the PDF chunks that are closest in meaning to the user's question.

This file is RAG step 3 ("Find"):
  1. Turn the question into numbers (an embedding), the same way the chunks were.
  2. Ask ChromaDB for the 5 chunks whose numbers are closest to the question's numbers.
  3. Throw away chunks that are too far away (they are about something else).
"""

from typing import Any  # Only used in the type hints below ("Any" = any kind of value).

# Reuse the database collection and the "text to numbers" function from chroma_pdf.py.
from kamran.chroma_pdf import collection, generate_embeddings

# Cosine distance: 0 = same meaning, 1 = unrelated. Measured on our PDFs: real questions 0.3-0.8,
# off-topic ones (recipes, news) 0.88+. Chunks further away than this are ignored,
# so the AI is not fed off-topic text. ponytail: one fixed cut-off, tune it if answers miss context.
MAX_DISTANCE = 0.85


# query_text = the user's question; top_k = how many chunks to return (5 by default);
# "-> list[dict[str, Any]]" means: this function returns a list of dictionaries.
def retrieve_top_k(query_text: str, top_k: int = 5, max_distance: float = MAX_DISTANCE) -> list[dict[str, Any]]:
    """Return the closest stored PDF chunks that are relevant enough; lower distances are closer."""
    query = query_text.strip()  # Remove spaces at the start and end of the question.
    if not query:  # An empty question cannot be searched: stop with an error.
        raise ValueError("Query text cannot be empty.")
    if top_k < 1:  # We must ask for at least one chunk.
        raise ValueError("top_k must be at least 1.")

    collection_size = collection.count()  # How many chunks are saved in the database.
    if collection_size == 0:  # No PDF uploaded yet: nothing to find, return an empty list.
        return []

    # Turn the question into its list of numbers. We send a list with one question,
    # so we take the first (and only) result with [0].
    query_embedding = generate_embeddings([query])[0]
    # Ask ChromaDB for the closest chunks.
    results = collection.query(
        query_embeddings=[query_embedding],  # The question's numbers.
        n_results=min(top_k, collection_size),  # Never ask for more chunks than exist.
        include=["documents", "metadatas", "distances"],  # We want the text, the page info and the distance.
    )

    # ChromaDB answers with lists inside lists (one inner list per question). We sent one question,
    # so we take [0]. "or [[]]" protects us if a list is missing: then we get an empty list.
    documents = (results.get("documents") or [[]])[0]  # The chunk texts.
    metadatas = (results.get("metadatas") or [[]])[0]  # File name and page of each chunk.
    distances = (results.get("distances") or [[]])[0]  # How far each chunk is from the question.

    # zip() walks through the three lists together, one chunk at a time.
    # We keep only the chunks that are close enough (distance not above 0.85).
    return [
        {"text": text, "metadata": metadata or {}, "distance": distance}
        for text, metadata, distance in zip(documents, metadatas, distances)
        if distance <= max_distance
    ]

from typing import Any

from kamran.chroma_pdf import collection, generate_embeddings

# Cosine distance: 0 = same meaning, 1 = unrelated. Measured on our PDFs: real questions 0.3-0.8,
# off-topic ones (recipes, news) 0.88+. Chunks further away than this are ignored,
# so the AI is not fed off-topic text. ponytail: one fixed cut-off, tune it if answers miss context.
MAX_DISTANCE = 0.85


def retrieve_top_k(query_text: str, top_k: int = 5, max_distance: float = MAX_DISTANCE) -> list[dict[str, Any]]:
    """Return the closest stored PDF chunks that are relevant enough; lower distances are closer."""
    query = query_text.strip()
    if not query:
        raise ValueError("Query text cannot be empty.")
    if top_k < 1:
        raise ValueError("top_k must be at least 1.")

    collection_size = collection.count()
    if collection_size == 0:
        return []

    query_embedding = generate_embeddings([query])[0]
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(top_k, collection_size),
        include=["documents", "metadatas", "distances"],
    )

    documents = (results.get("documents") or [[]])[0]
    metadatas = (results.get("metadatas") or [[]])[0]
    distances = (results.get("distances") or [[]])[0]

    return [
        {"text": text, "metadata": metadata or {}, "distance": distance}
        for text, metadata, distance in zip(documents, metadatas, distances)
        if distance <= max_distance
    ]

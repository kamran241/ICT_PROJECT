from typing import Any

from kamran.chroma_pdf import collection, generate_embeddings


def retrieve_top_k(query_text: str, top_k: int = 3) -> list[dict[str, Any]]:
    """Return the top cosine-nearest stored PDF chunks; lower distances are closer."""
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
    ]
# PDF Chunk Retrieval

This guide explains how to search the PDF chunks stored in ChromaDB. The
retrieval function is in [`kamran/reterivial.py`](../kamran/reterivial.py), and
the HTTP endpoint is defined in [`app.py`](../app.py).

## How retrieval works

When a search is submitted:

1. The query text is embedded using the same `all-MiniLM-L6-v2` model used for
   PDF chunks.
2. ChromaDB compares the query vector with vectors in the `pdf_documents`
   collection.
3. It returns up to `top_k` nearest chunks, along with their PDF filename,
   page number, and cosine distance.

The collection is configured with cosine distance and ChromaDB's HNSW vector
index. A lower distance means a closer match; it is not a percentage or
confidence score. Chunks with a distance above `MAX_DISTANCE` (0.85) are
dropped, so off-topic questions return few or no results. If the collection is
empty, retrieval returns no results.

The function returns matching text chunks. It does not generate a
natural-language answer; the chat route passes the chunks to
[`kamran/llm.py`](../kamran/llm.py), which asks the LLM to write the answer.

## Use the Python function

Run this from the `SmartBot` project folder:

```python
from kamran.reterivial import retrieve_top_k

matches = retrieve_top_k("What does the document say about belonging?", top_k=3)
for match in matches:
    print(match["metadata"].get("source"), match["metadata"].get("page"))
    print(match["text"])
    print("Cosine distance:", match["distance"])
```

`top_k` defaults to `5`. The function does not validate its input: pass a
non-empty question and a `top_k` of at least 1 (`app.py` checks the question
before calling it). If fewer chunks are stored than requested, the function
returns only the available chunks.

## Search API

Start the Flask app from the project folder:

```powershell
.\venv\Scripts\python.exe app.py
```

Send a JSON request to `POST /api/search/`. For example, in PowerShell:

```powershell
$body = @{
    query = "What does the document say about belonging?"
} | ConvertTo-Json

Invoke-RestMethod `
    -Uri "http://127.0.0.1:5000/api/search/" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
```

A successful response has this shape:

```json
{
  "query": "What does the document say about belonging?",
  "count": 1,
  "results": [
    {
      "text": "A matching text chunk...",
      "metadata": {
        "source": "document.pdf",
        "page": 2
      },
      "distance": 0.14
    }
  ]
}
```

The API always returns up to 3 chunks, ordered from closest to least close.
It returns HTTP `400` with an `error` message if the body is not a JSON
object, or `query` is missing or blank. An empty
collection returns HTTP `200` with `"count": 0` and an empty `results` list.

## Embedding model availability

Search must embed the query with the same model used to embed stored chunks.
The model is reused while the Python process is running, but it must be
available locally or downloaded from Hugging Face on its first load. If the
model is not cached and Hugging Face cannot be reached, embedding the query
will fail.

For details on PDF extraction, chunking, and indexing, see
[`pdf_embeddings.md`](pdf_embeddings.md).

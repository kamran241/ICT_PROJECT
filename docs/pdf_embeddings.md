# PDF Embedding API

This document explains how the Flask API processes an uploaded PDF, creates
embeddings from its text, and stores the results in ChromaDB.

## Overview

The PDF processing code is in [`kamran/chroma_pdf.py`](../kamran/chroma_pdf.py),
and the Flask routes are in [`app.py`](../app.py).

The upload flow is:

1. A client sends a PDF to `POST /api/pdf/` as multipart form data, using the
   field name `file`.
2. Flask checks that a file was provided and that its filename ends in `.pdf`.
   Uploads are limited to 25 MB.
3. Flask saves the PDF to a temporary folder and calls `process_pdf()` with its
   path. The temporary folder is removed after processing.
4. The PDF is read page by page, its text is divided into chunks, and each
   chunk is converted into an embedding vector.
5. Chunks, vectors, and page/source metadata are stored in ChromaDB.
6. If processing succeeds, the API responds with HTTP `201` and JSON similar
   to `{"status":"indexed","filename":"document.pdf"}`.

## How embeddings are generated

The API creates embeddings from the PDF's **text**, not directly from the PDF
file or its page images.

### 1. Extract text

`extract_pdf_text()` uses PyMuPDF (`fitz`) to open the PDF and call
`page.get_text()` for each page. Pages with no extractable text are skipped.
The page numbers recorded in metadata start at 1.

### 2. Split the text into chunks

`split_text_into_chunks()` splits each page's text into character-based chunks:

- Chunk size: 500 characters.
- Overlap: 50 characters.
- The next chunk starts 450 characters after the previous chunk started.

Keeping chunks relatively small allows each piece of text to be embedded and
searched individually. The overlap helps retain context across chunk
boundaries.

### 3. Convert chunks to vectors

`generate_embeddings()` uses the `SentenceTransformer` library and the
`all-MiniLM-L6-v2` model. It passes the list of text chunks to
`model.encode(chunks)`, which returns a numeric vector for each chunk. The
vectors are converted to regular Python lists before storage.

The model may need to be downloaded the first time it is used, so the first
PDF request can take longer.

### 4. Store the results

The code uses ChromaDB's persistent client and the collection named
`pdf_documents`. The collection uses cosine distance for vector comparisons.
For each chunk, it stores:

- The text chunk as the document.
- Its generated embedding vector.
- Metadata containing the source PDF filename and page number.
- An ID made from the PDF's SHA-256 content hash and the chunk's index.

Before saving, `process_pdf()` deletes every chunk already in the collection,
so the database only ever holds the most recently uploaded PDF. A PDF with no
extractable text is rejected before anything is deleted. The database
directory is `chroma_db` in the project folder.

## Run the API

From the `SmartBot` project folder, start Flask using the project's virtual
environment:

```powershell
.\venv\Scripts\python.exe app.py
```

In another PowerShell window, upload a PDF:

```powershell
curl.exe -X POST -F "file=@D:\path\to\document.pdf" http://127.0.0.1:5000/api/pdf/
```

Replace `D:\path\to\document.pdf` with the actual PDF path. A successful
response has status `201`. If the PDF has no extractable text, the API returns
an error instead. Scanned/image-only PDFs need OCR before this pipeline can
extract text; OCR is not currently included.

## Libraries used

The PDF embedding workflow uses these packages from `requirements.txt`:

- `Flask` for the HTTP API.
- `PyMuPDF` for extracting page text.
- `sentence-transformers` for generating text embeddings.
- `chromadb` for persistent vector storage and similarity-search support.

For querying the stored chunks, see [PDF Chunk Retrieval](retrieval.md).

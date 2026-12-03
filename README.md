# SmartBot PDF Assistant

A Flask application for uploading PDFs, indexing their text in ChromaDB, and asking questions grounded in the uploaded documents. It uses Sentence Transformers for embeddings, cosine-distance retrieval in ChromaDB, Groq for answer generation, and faster-whisper/pyttsx3 for speech endpoints.

## Run locally (Windows)

1. Install Python 3.10 or newer.
2. Open PowerShell in the `SmartBot` project folder.
3. Create and activate a virtual environment:
   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```
4. Install dependencies:
   ```powershell
   pip install -r requirements.txt
   ```
5. Copy `.env.example` to `.env` and set a valid `GROQ_API_KEY`:
   ```powershell
   Copy-Item .env.example .env
   ```
   Keep the real key private and only on the server.
6. Start the Flask development server:
   ```powershell
   python app.py
   ```
7. Open the chat at <http://127.0.0.1:5000/> or the full technical guide at <http://127.0.0.1:5000/docs/>.

The Sentence Transformer and faster-whisper models may need to download the first time they are used.

## Request and data flow

```text
Browser
  ├─ POST /api/pdf/ ─> app.py ─> kamran/chroma_pdf.py
  │                                  ├─ PyMuPDF extracts page text
  │                                  ├─ Sentence Transformers embeds chunks
  │                                  └─ ChromaDB persists chunks/vectors in ./chroma_db
  └─ POST /api/chat/ ─> app.py ─> kamran/reterivial.py ─> ChromaDB cosine retrieval
                                             └─ kamran/llm.py ─> Groq chat completion
```

The original PDF upload is stored temporarily while indexing. ChromaDB keeps the indexed chunks, vectors, and source/page metadata in its persistent database directory. Chat sends the question and retrieved text passages to Groq; the API key is read from `.env` on the server.

## Main endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /` | PDF chat interface |
| `GET /docs/` | Technical documentation page |
| `POST /api/pdf/` | Index a PDF multipart upload (`file`) |
| `POST /api/search/` | Return relevant chunks for a JSON query |
| `POST /api/chat/` | Retrieve chunks and generate a grounded answer |
| `POST /api/stt/` | Transcribe an audio upload (`audio`) |
| `POST /api/tts/` | Return speech audio for JSON text |

For function-by-function explanations, HTML/CSS details, embedding storage, cosine retrieval, and deployment notes, run the app and visit `/docs/`.

## Public deployment

The documentation URL is served by Flask and becomes publicly accessible after deploying the application behind a production WSGI server with HTTPS. Do not expose Flask's development server directly to the internet. Configure secrets on the host and use persistent storage for `chroma_db`.

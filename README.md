# SmartBot PDF Assistant

A Flask application for uploading PDFs, indexing their text in ChromaDB, and asking questions grounded in the uploaded documents. It uses Sentence Transformers for embeddings, cosine-distance retrieval in ChromaDB, Groq for answer generation, and SQLite (`database/chats.db`) to save conversations in a ChatGPT-style sidebar.

## Quick start: chatbot + presentation with one command

From the `SmartBot` folder, in Git Bash (or a Mac/Linux terminal):

```bash
bash run.sh
```

- Chatbot: <http://localhost:5000>
- Presentation: <http://localhost:5173>
- Press **Ctrl+C** once to stop both.

The first run installs the Python and presentation packages automatically, which takes a few minutes. You still need a `.env` file with your `GROQ_API_KEY` (step 5 below).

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

The Sentence Transformer model may need to download the first time they are used.

## Change the look

The page is three small files:

- `templates/index.html`: what is on the page (sidebar, chat, question box).
- `static/style.css`: how it looks. The colours, corner roundness and font are at the very top. Change one, save, and press F5.
- `static/app.js`: what happens when you click (send a question, upload a PDF, open a chat).

## Request and data flow

```text
Browser
  ├─ POST /api/pdf/ ─> app.py ─> kamran/chroma_pdf.py
  │                                  ├─ PyMuPDF extracts page text
  │                                  ├─ Sentence Transformers embeds chunks
  │                                  └─ ChromaDB persists chunks/vectors in ./chroma_db
  └─ POST /api/chat/ ─> app.py ─> kamran/reterivial.py ─> ChromaDB cosine retrieval
                                             ├─ kamran/llm.py ─> Groq chat completion
                                             └─ kamran/chat_db.py ─> SQLite database/chats.db
```

## How a question is answered

1. The question (plus the previous question, so follow-ups like "explain more" still find the right pages) is embedded and the 5 closest chunks are fetched from ChromaDB.
2. Chunks with a cosine distance above `MAX_DISTANCE` (0.85, in `kamran/reterivial.py`) are dropped, so off-topic text is never sent to the AI.
3. The chunks and the last 6 messages of the chat go to Groq, which answers with page citations or says the answer is not in the PDFs.
4. The question and answer (with its sources) are saved in `database/chats.db`; the chat appears in the left sidebar.

PDFs are split into ~800-character chunks that end at a sentence or word, with 150 characters of overlap. Re-uploading a PDF with the same name replaces its old chunks.

The original PDF upload is stored temporarily while indexing. ChromaDB keeps the indexed chunks, vectors, and source/page metadata in its persistent database directory. Chat sends the question and retrieved text passages to Groq; the API key is read from `.env` on the server.

## Main endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /` | PDF chat interface |
| `GET /docs/` | Technical documentation page |
| `POST /api/pdf/` | Index a PDF multipart upload (`file`) |
| `POST /api/search/` | Return relevant chunks for a JSON query |
| `POST /api/chat/` | JSON `{question, chat_id?}`: retrieve chunks, answer, save to the chat (a new chat is created when `chat_id` is missing) |
| `GET /api/chats/` | List saved chats for the sidebar |
| `GET /api/chats/<id>/` | All messages of one chat |
| `DELETE /api/chats/<id>/` | Delete a chat and its messages |

Quick checks: `python -m kamran.chat_db`.

For function-by-function explanations, HTML/CSS details, embedding storage, cosine retrieval, and deployment notes, run the app and visit `/docs/`.

## Public deployment

The documentation URL is served by Flask and becomes publicly accessible after deploying the application behind a production WSGI server with HTTPS. Do not expose Flask's development server directly to the internet. Configure secrets on the host and use persistent storage for `chroma_db` and `database/`.

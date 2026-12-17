# Viva guide: Kamran's part of SmartBot

Line numbers are written as `file:line`, for example `app.py:196` means line 196 of `app.py`. Open the file in VS Code and press Ctrl+G to jump to a line.

## 1. The big picture (learn this first)

```
Upload PDF
  -> chroma_pdf.py : read, cut into pieces, turn into numbers
  -> saved in ChromaDB

Ask a question
  -> reterivial.py : find the 5 closest pieces
  -> llm.py        : Groq writes the answer from those pieces
  -> chat_db.py    : save the question and answer in SQLite
```

`app.py` is the manager: it receives the browser's request and calls these files in order.

> SmartBot uses RAG: when you upload a PDF, we cut it into small pieces, turn each piece into numbers that describe its meaning, and save them in ChromaDB. When you ask a question, we find the 5 pieces closest in meaning, and the AI answers only from those pieces, with the page number. So the answer comes from your document, not from the AI's memory.

## 2. Sessions and the port: where we are

**Port.** `app.py:196` `app.run()` starts Flask on its default address, **http://localhost:5000**. The chat page, the `/api/...` routes and Waiz's Study Rescue (`app.py:35`) all share this one server and port.

**Sessions.** There is **no login, no cookie and no Flask session**. The "session" is just the chat id:

| Step | Code |
|---|---|
| Browser remembers the open chat (null = new chat) | `app.js:12` `let chatId = null;` |
| Sends it with every question | `app.js:191` |
| Server checks that the chat exists | `app.py:137` |
| Server loads that chat's old messages | `app.py:141` |
| New chat is created only after a successful answer | `app.py:165` |
| Browser remembers the new id | `app.js:200` |

**Likely trick question:** "Can two users see each other's chats?" Yes. With no login, everyone who opens the same server shares the same chats and the same PDF. That's a known limitation, and the fix would be a login with a `user_id` column.

> We don't use login sessions. The browser remembers which chat is open by its id and sends it with each question. The server keeps the full history in SQLite and gives the AI the last 6 messages, so it remembers the conversation.

## 3. How data is stored

SmartBot has two databases, each with one job:

| | ChromaDB | SQLite |
|---|---|---|
| Stores | The PDF: its pieces and their meaning-numbers | The chats: questions and answers |
| Location | `SmartBot/chroma_db/` | `SmartBot/database/chats.db` |
| Code | `kamran/chroma_pdf.py`, `kamran/reterivial.py` | `kamran/chat_db.py` |
| Searched by | Meaning (closest numbers) | Chat id |

> We use two databases because each is good at a different job: ChromaDB finds text by meaning, and SQLite stores the conversation history.

### Chats: SQLite, `database/chats.db` (`kamran/chat_db.py`)

| Line | What it does |
|---|---|
| `chat_db.py:17` | `DB_PATH`: where the file is |
| `chat_db.py:24` | `sqlite3.connect`: opens the file |
| `chat_db.py:26` | `PRAGMA foreign_keys = ON`: makes the cascade delete work |
| `chat_db.py:40-48` | The two tables: `chats` and `messages` |
| `chat_db.py:48` | `ON DELETE CASCADE`: deleting a chat deletes its messages |
| `chat_db.py:60` | The title is the first question, cut to 60 letters |
| `chat_db.py:100` | `json.dumps`: the list of sources becomes text so SQLite can store it |
| `chat_db.py:89` | `json.loads`: turns that text back into a list |

**The `chats` table:** one row per conversation.

| id | title | updated_at |
|---|---|---|
| 1 | What is business intelligence? | 2026-12-14 21:50 |

**The `messages` table:** one row per question or answer.

| id | chat_id | role | content | sources |
|---|---|---|---|---|
| 1 | 1 | user | What is BI? | [] |
| 2 | 1 | assistant | BI is... | [{"source":"notes.pdf","page":1}] |

- **chat_id** links each message to its chat.
- **role** is `user` (question) or `assistant` (answer).
- **sources** is the list of pages, saved as JSON text.
- All queries use `?` placeholders, which protect against **SQL injection**.

### PDF: ChromaDB, `chroma_db/`

- `chroma_pdf.py:20` sets the folder.
- `chroma_pdf.py:25-30` set up the collection `pdf_documents`, which uses **cosine** distance.
- The PDF file itself is **not kept**: `app.py:72` puts it in a `TemporaryDirectory`, which deletes itself.
- **New upload = fresh database:** each upload first deletes all old pieces, so only the newest PDF is searched.

For every piece, ChromaDB stores four things:

| Stored | Example |
|---|---|
| id | `3f9a..._0`: the file's SHA-256 fingerprint plus the piece number |
| text | "Business intelligence is the practice of..." (up to 140 words) |
| embedding | 384 numbers that describe the meaning |
| metadata | `{"source": "notes.pdf", "page": 1}` |

**The files on disk:**
- `chroma_db/chroma.sqlite3`: the text, ids and page info. ChromaDB itself uses SQLite inside.
- `chroma_db/73afe39f.../` (`data_level0.bin` and others): the **HNSW search index**, which lets ChromaDB find the closest numbers quickly.

### Other files: nothing is kept

| Thing | Where it goes |
|---|---|
| Uploaded PDF | Temporary folder, deleted after the pieces are saved |
| Mic recording (.webm) | Temporary folder, deleted after turning it into text |
| Listen sound (.wav) | Temporary folder, deleted after sending it to the browser |
| Groq API key | `.env` file, never in the code |

## 4. The three files

### chroma_pdf.py: saving the PDF

| Function | Line | In simple words |
|---|---|---|
| `extract_pdf_text` | 33 | PyMuPDF reads the text page by page |
| `split_text_into_chunks` | 50 | Cuts the text into pieces of 140 words; each piece shares 25 words with the next one |
| `_model` | 63-67 | Loads `all-MiniLM-L6-v2` once; `@lru_cache` remembers it |
| `generate_embeddings` | 70 | Text becomes 384 numbers that describe its meaning |
| `process_pdf` | 76 | Main function: read, cut, delete old pieces (line 93), then `upsert` (line 95) |

**Why overlap?** A cut can fall in the middle of a sentence. Repeating 25 words gives the next piece the words just before the cut, so the meaning is not lost.

### reterivial.py: finding the right pieces

- Line 15, `MAX_DISTANCE = 0.85`: pieces further than this are thrown away, because they're not related.
- Line 19, `retrieve_top_k(question, top_k=5)` works in four steps:

1. If the database is empty, it returns nothing (line 24).
2. It turns the question into numbers **with the same model** as the pieces.
3. `collection.query` finds the closest ones (line 30).
4. It keeps only those within 0.85 (line 44).

**Distance:** 0 means the same meaning, and bigger means more different.

### llm.py: writing the answer

- Line 25, `SYSTEM_PROMPT`: the AI's rules. Answer only from the PDF, say "not found" if the answer isn't there, and mention the page.
- Line 34, `HISTORY_LIMIT = 6`: only the last 6 messages are sent, so the AI remembers the chat but requests stay small.
- Line 39, `generate_answer` builds the message list in three parts:
  - the system rules (line 56);
  - the old messages (line 58);
  - the question together with the PDF pieces (line 61).
- Line 69 sets the model, `openai/gpt-oss-120b` on **Groq**.
- Line 71 sets `temperature=0.2`: low means fact-like and less creative.
- Two errors (lines 15 and 20): no API key returns **503**, and Groq failing returns **502**.

## 5. What to study, in order

1. **RAG in one sentence**, plus why it's used: the AI answers from your PDF, not from memory, so it doesn't make things up.
2. **Embeddings and cosine distance**: meaning as numbers; close numbers means close meaning.
3. **Chunking**: why 140 words, and why the overlap. The model reads about 256 small word parts at a time, and 140 normal words fit inside that.
4. **Two databases**: ChromaDB for meaning search, SQLite for chat history.
5. **The request flow** in `chat()`, `app.py:130-170`: check the input, load the history, find the pieces, get the AI answer, save.
6. **The "session" is only `chat_id`**, and the shared-users limitation.
7. **HTTP basics**: GET vs POST, status codes 200/400/404/502/503, and JSON.

## 6. Live changes ma'am may ask for

| She asks | Where | Change |
|---|---|---|
| "Use fewer or more PDF pieces" | `reterivial.py:19` | `top_k=5` to `top_k=3` |
| "Make it stricter or looser" | `reterivial.py:15` | `0.85` to `0.6` (stricter) |
| "Smaller chunks" | `chroma_pdf.py:50` | `chunk_size=140` to `100` (then upload the PDF again) |
| "Answer in Urdu / bullet points / shorter" | `llm.py:25` | Add a rule line inside `SYSTEM_PROMPT`, e.g. `- Always answer in Urdu.` |
| "More creative answers" | `llm.py:71` | `0.2` to `0.8` |
| "Remember more of the chat" | `llm.py:34` | `6` to `10` |
| "Shorter chat titles" | `chat_db.py:60` | `[:60]` to `[:30]` |
| "Run on another port" | `app.py:196` | `app.run(port=8000)` |
| "Change the upload limit" | `app.py:34` | `25` to `10` (MB) |

**Rules for live changes:**

1. **Stop and restart the server** after every Python change: press Ctrl+C in the terminal, then run it again with the command below.
2. **Keep the indentation exactly the same**, because Python breaks if the spaces are off.
3. A **chunking** change only affects newly uploaded PDFs, so upload the PDF again.
4. A change in `app.js` or `index.html` only needs a page refresh (Ctrl+F5), not a restart.
5. If something breaks, read the **last line of the red error** in the terminal; it names the file and the line.

```
.\venv\Scripts\python.exe app.py
```

Practise 3 or 4 of these changes once before the viva (change, restart, test, then change back), so you're comfortable doing it live.

## 7. Quick answers for likely questions

**Why not store the whole PDF?**

> We only need the text pieces to answer. Keeping just the pieces saves space and keeps the user's file private.

**Why SQLite?**

> It's a whole database in one file, built into Python, with no server to install. That's perfect for a small app.

**What is SQL injection, and are you safe?**

> It's when someone types database commands into a form. We use ? placeholders, so the user's text is always treated as text, never as a command.

**What happens if the answer isn't in the PDF?**

> Pieces further than 0.85 in distance are dropped, and the AI's rules say: if it's not in the context, say you couldn't find it.

**Why does an upload empty the old data?**

> So SmartBot always answers from the file you just gave it, never mixing in an old document.

**Why the same embedding model for the question and the pieces?**

> Different models make different numbers. To compare meanings, both must be made by the same model, all-MiniLM-L6-v2.

**Why temperature 0.2?**

> Low temperature makes the AI stick to the facts in the PDF instead of being creative.

**Do you use SQLite?**

> Yes. Our code uses it for chat history in database/chats.db through kamran/chat_db.py, and ChromaDB also uses SQLite inside, in chroma.sqlite3.

"""Saves conversations in a separate SQLite file (database/chats.db).

This is the chatbot's "memory": the chat list on the left and every message in it.
It is NOT part of RAG; RAG uses ChromaDB (chroma_pdf.py). This file uses SQLite.

Two tables:
  chats    - one row per conversation (shown in the left sidebar)
  messages - every user question and assistant answer, linked to a chat
"""

import json  # Stores the list of sources as text.
import sqlite3  # Built-in SQLite database driver.
from contextlib import contextmanager  # Lets us write our own "with ..." block (see _connect below).
from pathlib import Path  # Easy and safe way to work with file and folder paths.

# The database file: database/chats.db inside the project folder.
DB_PATH = Path(__file__).resolve().parent.parent / "database" / "chats.db"


@contextmanager  # Turns this function into something we can use as "with _connect() as conn:".
def _connect():
    """Open the database, save changes when the block ends, and always close the file."""
    DB_PATH.parent.mkdir(exist_ok=True)  # Create the database folder the first time.
    conn = sqlite3.connect(DB_PATH)  # Open the database file (SQLite creates it if it does not exist).
    conn.row_factory = sqlite3.Row  # Rows behave like dictionaries.
    conn.execute("PRAGMA foreign_keys = ON")  # Deleting a chat also deletes its messages.
    try:
        with conn:  # Commits on success, rolls back on error.
            yield conn  # Hand the connection to the code inside the "with" block.
    finally:
        conn.close()  # Always close the file at the end, even if there was an error.


def init_db():
    """Create the two tables the first time the app starts (does nothing if they already exist)."""
    with _connect() as conn:
        conn.executescript(  # Run several SQL commands at once.
            """
            -- Table 1: one row per conversation.
            CREATE TABLE IF NOT EXISTS chats (
                id INTEGER PRIMARY KEY AUTOINCREMENT,         -- 1, 2, 3... given automatically
                title TEXT NOT NULL,                          -- the first question, shown in the sidebar
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,    -- when the chat was made
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP     -- when the last message was added
            );
            -- Table 2: every question and answer.
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,         -- message number, also keeps the order
                chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,  -- which chat it belongs to
                role TEXT NOT NULL,                           -- "user" (question) or "assistant" (answer)
                content TEXT NOT NULL,                        -- the text of the message
                sources TEXT DEFAULT '[]',                    -- the PDF pages used, saved as JSON text
                created_at TEXT DEFAULT CURRENT_TIMESTAMP     -- when the message was saved
            );
            """
        )


def create_chat(first_question):
    """Make a new chat and return its id."""
    # Clean up extra spaces and keep at most 60 characters.
    title = " ".join(first_question.split())[:60]  # The first question becomes the chat title.
    with _connect() as conn:
        # "?" is filled with the title safely (this protects against SQL injection).
        # lastrowid = the id SQLite just gave to the new row.
        return conn.execute("INSERT INTO chats (title) VALUES (?)", (title,)).lastrowid


def chat_exists(chat_id):
    """True if a chat with this id is in the database."""
    with _connect() as conn:
        # fetchone() returns the row, or None if there is no such chat.
        return conn.execute("SELECT 1 FROM chats WHERE id = ?", (chat_id,)).fetchone() is not None


def list_chats():
    """All chats for the sidebar, the most recently used first."""
    with _connect() as conn:
        rows = conn.execute("SELECT id, title, updated_at FROM chats ORDER BY updated_at DESC, id DESC")
        return [dict(row) for row in rows.fetchall()]  # Turn each row into a normal dictionary.


def get_messages(chat_id):
    """All messages of one chat, in the order they were written."""
    with _connect() as conn:
        rows = conn.execute(
            "SELECT role, content, sources FROM messages WHERE chat_id = ? ORDER BY id", (chat_id,)
        ).fetchall()
        return [
            # json.loads turns the saved sources text back into a Python list.
            {"role": row["role"], "content": row["content"], "sources": json.loads(row["sources"])}
            for row in rows
        ]


def add_message(chat_id, role, content, sources=None):
    """Save one question or answer in a chat."""
    with _connect() as conn:
        conn.execute(
            "INSERT INTO messages (chat_id, role, content, sources) VALUES (?, ?, ?, ?)",
            # json.dumps turns the list of sources into text so SQLite can store it.
            (chat_id, role, content, json.dumps(sources or [])),
        )
        # Move this chat to the top of the sidebar.
        conn.execute("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", (chat_id,))


def delete_chat(chat_id):
    """Delete a chat (and, through ON DELETE CASCADE, all its messages). True if it existed."""
    with _connect() as conn:
        # rowcount = how many rows were deleted: 1 if the chat existed, 0 if not.
        return conn.execute("DELETE FROM chats WHERE id = ?", (chat_id,)).rowcount > 0


# Quick self-check: python -m kamran.chat_db
# It uses a separate test file, tries every function once, and deletes the test file again.
if __name__ == "__main__":
    DB_PATH = Path(__file__).resolve().parent.parent / "database" / "test_chats.db"
    init_db()
    chat = create_chat("  What is   belonging? ")
    add_message(chat, "user", "What is belonging?")
    add_message(chat, "assistant", "It is...", [{"source": "a.pdf", "page": 2}])
    assert list_chats()[0]["title"] == "What is belonging?"  # Extra spaces were cleaned up.
    assert get_messages(chat)[1]["sources"] == [{"source": "a.pdf", "page": 2}]  # Sources came back as a list.
    assert delete_chat(chat) and get_messages(chat) == []  # Deleting the chat deleted its messages.
    DB_PATH.unlink()  # Remove the test file.
    print("chat_db OK")

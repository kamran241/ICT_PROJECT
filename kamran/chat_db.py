"""Saves conversations in a separate SQLite file (database/chats.db).

Two tables:
  chats    - one row per conversation (shown in the left sidebar)
  messages - every user question and assistant answer, linked to a chat
"""

import json  # Stores the list of sources as text.
import sqlite3  # Built-in SQLite database driver.
from contextlib import contextmanager
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent / "database" / "chats.db"


@contextmanager
def _connect():
    """Open the database, save changes when the block ends, and always close the file."""
    DB_PATH.parent.mkdir(exist_ok=True)  # Create the database folder the first time.
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # Rows behave like dictionaries.
    conn.execute("PRAGMA foreign_keys = ON")  # Deleting a chat also deletes its messages.
    try:
        with conn:  # Commits on success, rolls back on error.
            yield conn
    finally:
        conn.close()


def init_db():
    with _connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS chats (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                sources TEXT DEFAULT '[]',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )


def create_chat(first_question):
    title = " ".join(first_question.split())[:60]  # The first question becomes the chat title.
    with _connect() as conn:
        return conn.execute("INSERT INTO chats (title) VALUES (?)", (title,)).lastrowid


def chat_exists(chat_id):
    with _connect() as conn:
        return conn.execute("SELECT 1 FROM chats WHERE id = ?", (chat_id,)).fetchone() is not None


def list_chats():
    with _connect() as conn:
        rows = conn.execute("SELECT id, title, updated_at FROM chats ORDER BY updated_at DESC, id DESC")
        return [dict(row) for row in rows.fetchall()]


def get_messages(chat_id):
    with _connect() as conn:
        rows = conn.execute(
            "SELECT role, content, sources FROM messages WHERE chat_id = ? ORDER BY id", (chat_id,)
        ).fetchall()
        return [
            {"role": row["role"], "content": row["content"], "sources": json.loads(row["sources"])}
            for row in rows
        ]


def add_message(chat_id, role, content, sources=None):
    with _connect() as conn:
        conn.execute(
            "INSERT INTO messages (chat_id, role, content, sources) VALUES (?, ?, ?, ?)",
            (chat_id, role, content, json.dumps(sources or [])),
        )
        # Move this chat to the top of the sidebar.
        conn.execute("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", (chat_id,))


def delete_chat(chat_id):
    with _connect() as conn:
        return conn.execute("DELETE FROM chats WHERE id = ?", (chat_id,)).rowcount > 0


# Quick self-check: python -m kamran.chat_db
if __name__ == "__main__":
    DB_PATH = Path(__file__).resolve().parent.parent / "database" / "test_chats.db"
    init_db()
    chat = create_chat("  What is   belonging? ")
    add_message(chat, "user", "What is belonging?")
    add_message(chat, "assistant", "It is...", [{"source": "a.pdf", "page": 2}])
    assert list_chats()[0]["title"] == "What is belonging?"
    assert get_messages(chat)[1]["sources"] == [{"source": "a.pdf", "page": 2}]
    assert delete_chat(chat) and get_messages(chat) == []
    DB_PATH.unlink()
    print("chat_db OK")

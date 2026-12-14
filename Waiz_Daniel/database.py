from contextlib import contextmanager
import os
import sqlite3
from pathlib import Path


def get_database_path():
    serverless_environment = any(
        os.getenv(name)
        for name in ("VERCEL", "AWS_LAMBDA_FUNCTION_NAME", "AZURE_FUNCTIONS_ENVIRONMENT")
    )
    if serverless_environment:
        return "/tmp/study_rescue.db"

    module_directory = Path(__file__).resolve().parent
    try:
        module_directory.mkdir(parents=True, exist_ok=True)
        test_file = module_directory / ".write_test"
        test_file.touch(exist_ok=True)
        test_file.unlink()
        return str(module_directory / "study_rescue.db")
    except OSError:
        return "/tmp/study_rescue.db"


DATABASE_PATH = get_database_path()


@contextmanager
def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        with connection:
            yield connection
    finally:
        connection.close()


def init_db():
    with get_connection() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS profile (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                student_name TEXT NOT NULL DEFAULT '',
                course_name TEXT NOT NULL DEFAULT '',
                exam_date TEXT,
                study_hours_per_week REAL NOT NULL DEFAULT 10
            );

            CREATE TABLE IF NOT EXISTS topics (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                importance INTEGER NOT NULL DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
                difficulty INTEGER NOT NULL DEFAULT 3 CHECK (difficulty BETWEEN 1 AND 5),
                estimated_hours REAL NOT NULL DEFAULT 1 CHECK (estimated_hours >= 0),
                completed_hours REAL NOT NULL DEFAULT 0 CHECK (completed_hours >= 0),
                deadline TEXT,
                status TEXT NOT NULL DEFAULT 'pending',
                sort_order INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS uploaded_files (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                original_filename TEXT NOT NULL,
                stored_filename TEXT NOT NULL UNIQUE,
                extension TEXT NOT NULL,
                content_type TEXT NOT NULL,
                file_size INTEGER NOT NULL,
                extracted_text TEXT NOT NULL DEFAULT '',
                uploaded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS preparation_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                source_file_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (source_file_id, title),
                FOREIGN KEY (source_file_id) REFERENCES uploaded_files(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS study_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                topic_id INTEGER,
                planned_hours REAL NOT NULL,
                actual_hours REAL NOT NULL DEFAULT 0,
                session_date TEXT,
                completed INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
            );

            INSERT OR IGNORE INTO profile (
                id, student_name, course_name, exam_date, study_hours_per_week
            ) VALUES (1, '', '', NULL, 10);
            """
        )


def get_profile():
    init_db()
    with get_connection() as connection:
        row = connection.execute("SELECT * FROM profile WHERE id = 1").fetchone()
        return dict(row) if row else None


def save_profile(data):
    init_db()
    with get_connection() as connection:
        connection.execute(
            """
            UPDATE profile
            SET student_name = ?,
                course_name = ?,
                exam_date = ?,
                study_hours_per_week = ?
            WHERE id = 1
            """,
            (
                str(data.get("student_name", "")).strip(),
                str(data.get("course_name", "")).strip(),
                data.get("exam_date") or None,
                max(0.0, float(data.get("study_hours_per_week", 10))),
            ),
        )
    return get_profile()


def list_topics():
    init_db()
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT * FROM topics ORDER BY sort_order ASC, id ASC"
        ).fetchall()
        return [dict(row) for row in rows]


def add_topic(data):
    init_db()
    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO topics (
                name, importance, difficulty, estimated_hours,
                completed_hours, deadline, status, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(data["name"]).strip(),
                int(data.get("importance", 3)),
                int(data.get("difficulty", 3)),
                max(0.0, float(data.get("estimated_hours", 1))),
                max(0.0, float(data.get("completed_hours", 0))),
                data.get("deadline") or None,
                str(data.get("status", "pending")),
                int(data.get("sort_order", 0)),
            ),
        )
        topic_id = cursor.lastrowid
        row = connection.execute("SELECT * FROM topics WHERE id = ?", (topic_id,)).fetchone()
        return dict(row)


def update_topic(topic_id, data):
    init_db()
    existing = get_topic(topic_id)
    if existing is None:
        return None

    fields = {
        "name": str(data.get("name", existing["name"])).strip(),
        "importance": int(data.get("importance", existing["importance"])),
        "difficulty": int(data.get("difficulty", existing["difficulty"])),
        "estimated_hours": max(
            0.0, float(data.get("estimated_hours", existing["estimated_hours"]))
        ),
        "completed_hours": max(
            0.0, float(data.get("completed_hours", existing["completed_hours"]))
        ),
        "deadline": data.get("deadline") or existing["deadline"],
        "status": str(data.get("status", existing["status"])),
        "sort_order": int(data.get("sort_order", existing["sort_order"])),
    }
    if float(fields["completed_hours"]) >= float(fields["estimated_hours"]):
        fields["status"] = "complete"

    with get_connection() as connection:
        connection.execute(
            """
            UPDATE topics
            SET name = ?, importance = ?, difficulty = ?, estimated_hours = ?,
                completed_hours = ?, deadline = ?, status = ?, sort_order = ?
            WHERE id = ?
            """,
            (
                fields["name"],
                fields["importance"],
                fields["difficulty"],
                fields["estimated_hours"],
                fields["completed_hours"],
                fields["deadline"],
                fields["status"],
                fields["sort_order"],
                topic_id,
            ),
        )
    return get_topic(topic_id)


def get_topic(topic_id):
    init_db()
    with get_connection() as connection:
        row = connection.execute("SELECT * FROM topics WHERE id = ?", (topic_id,)).fetchone()
        return dict(row) if row else None


def delete_topic(topic_id):
    init_db()
    with get_connection() as connection:
        cursor = connection.execute("DELETE FROM topics WHERE id = ?", (topic_id,))
        return cursor.rowcount > 0


def save_study_sessions(schedule):
    init_db()
    with get_connection() as connection:
        connection.execute("DELETE FROM study_sessions")
        connection.executemany(
            """
            INSERT INTO study_sessions (
                topic_id, planned_hours, actual_hours, session_date, completed
            ) VALUES (?, ?, 0, ?, 0)
            """,
            [
                (
                    item["topic_id"],
                    item["allocated_hours"],
                    item["session_date"],
                )
                for item in schedule
            ],
        )


def get_study_sessions():
    init_db()
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT s.*, t.name AS topic_name
            FROM study_sessions s
            LEFT JOIN topics t ON t.id = s.topic_id
            ORDER BY s.session_date ASC, s.id ASC
            """
        ).fetchall()
        return [dict(row) for row in rows]


def add_uploaded_file(
    original_filename, stored_filename, extension, content_type, file_size, extracted_text
):
    init_db()
    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO uploaded_files (
                original_filename, stored_filename, extension, content_type,
                file_size, extracted_text
            ) VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                original_filename,
                stored_filename,
                extension,
                content_type,
                file_size,
                extracted_text,
            ),
        )
        file_id = cursor.lastrowid
    return get_uploaded_file(file_id)


def list_uploaded_files():
    init_db()
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, original_filename, extension, content_type, file_size,
                   length(extracted_text) AS extracted_chars, uploaded_at
            FROM uploaded_files
            ORDER BY uploaded_at DESC, id DESC
            """
        ).fetchall()
        return [dict(row) for row in rows]


def get_uploaded_file(file_id):
    init_db()
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM uploaded_files WHERE id = ?", (file_id,)
        ).fetchone()
        return dict(row) if row else None


def save_preparation_items(file_id, items):
    init_db()
    rows = []
    for item in items:
        title = str(item.get("title", "")).strip()
        description = str(item.get("description", "")).strip()
        if title:
            rows.append((file_id, title, description))

    with get_connection() as connection:
        connection.executemany(
            """
            INSERT INTO preparation_items (source_file_id, title, description)
            VALUES (?, ?, ?)
            ON CONFLICT (source_file_id, title) DO UPDATE SET
                description = excluded.description,
                updated_at = CURRENT_TIMESTAMP
            """,
            rows,
        )
    return list_preparation_items(file_id)


def list_preparation_items(file_id):
    init_db()
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, source_file_id, title, description, created_at, updated_at
            FROM preparation_items
            WHERE source_file_id = ?
            ORDER BY id ASC
            """,
            (file_id,),
        ).fetchall()
        return [dict(row) for row in rows]

# ============================================================
# translator.py  -  MODULE 2: Language Translator
# Translates text with deep-translator and saves history in SQLite.
# ============================================================

# sqlite3 is Python's built-in database library
import sqlite3

# requests lets us call the backup translation website directly
import requests

# GoogleTranslator does the actual translation (free, no API key needed)
from deep_translator import GoogleTranslator

# Free backup translation service, used only if Google is busy or blocked
BACKUP_URL = "https://api.mymemory.translated.net/get"

# Dictionary of languages we support:  "Name shown to user": "language code"
LANGUAGES = {
    "English": "en",
    "Urdu": "ur",
    "Arabic": "ar",
    "French": "fr",
    "Spanish": "es",
    "German": "de",
    "Hindi": "hi",
    "Turkish": "tr",
    "Chinese": "zh-CN",
}


def create_table(db_path):
    # Open (or create) the database file
    connection = sqlite3.connect(db_path)
    # Create the history table only if it does not already exist
    connection.execute(
        "CREATE TABLE IF NOT EXISTS translation_history ("
        "id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "original TEXT, translated TEXT, source TEXT, target TEXT, "
        "created_at TEXT DEFAULT CURRENT_TIMESTAMP)"
    )
    # Save the changes and close the database
    connection.commit()
    connection.close()


def translate_text(text, source, target):
    # First try Google Translate
    try:
        return GoogleTranslator(source=source, target=target).translate(text)
    except Exception:
        pass  # Google failed, so we try the backup below

    # The backup calls "detect language" Autodetect instead of auto
    if source == "auto":
        source = "Autodetect"

    # Ask the backup, e.g. langpair "Autodetect|en" means "any language to English"
    params = {"q": text, "langpair": source + "|" + target}
    try:
        response = requests.get(BACKUP_URL, params=params, timeout=15)
        data = response.json()
    except Exception:
        return None  # no internet or the site is down

    # responseStatus 200 means the translation worked
    if str(data.get("responseStatus")) != "200":
        return None
    return data["responseData"]["translatedText"]


def save_history(db_path, original, translated, source, target):
    # Open the database
    connection = sqlite3.connect(db_path)
    # Insert one new row. The "?" marks keep the data safe (no SQL injection)
    connection.execute(
        "INSERT INTO translation_history (original, translated, source, target) VALUES (?, ?, ?, ?)",
        (original, translated, source, target),
    )
    # Save and close
    connection.commit()
    connection.close()


def get_history(db_path, limit):
    # Open the database
    connection = sqlite3.connect(db_path)
    # Get the newest translations first
    rows = connection.execute(
        "SELECT original, translated, source, target FROM translation_history ORDER BY id DESC LIMIT ?",
        (limit,),
    ).fetchall()
    connection.close()

    # Turn each row (a tuple) into a dictionary so the browser can read it easily
    history = []
    for row in rows:
        history.append({"original": row[0], "translated": row[1], "source": row[2], "target": row[3]})
    return history

# ============================================================
# quiz.py  -  MODULE 3: Quiz Assistant
# Asks the AI to write a quiz, checks the answers, saves scores.
# ============================================================

# sqlite3 is Python's built-in database library
import sqlite3

# json turns text like '{"a": 1}' into Python dictionaries and back
import json

# random lets us shuffle the answer options
import random

# We reuse the Groq helper from the chat module to ask the AI for questions
from modules import chatbot

# Allowed difficulty levels
DIFFICULTIES = ["easy", "medium", "hard"]

# ---------------- DATABASE TABLES ----------------
def create_table(db_path):
    # Open (or create) the database file
    connection = sqlite3.connect(db_path)

    # Table 1: every quiz we make, with its questions AND answers (stored as JSON text)
    connection.execute(
        "CREATE TABLE IF NOT EXISTS quizzes ("
        "id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "topic TEXT, questions TEXT, "
        "created_at TEXT DEFAULT CURRENT_TIMESTAMP)"
    )

    # Table 2: player scores
    connection.execute(
        "CREATE TABLE IF NOT EXISTS quiz_scores ("
        "id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "name TEXT, topic TEXT, score INTEGER, total INTEGER, "
        "created_at TEXT DEFAULT CURRENT_TIMESTAMP)"
    )

    # Older databases do not have the "topic" column yet, so add it.
    # If it already exists, SQLite gives an error, which we simply ignore.
    try:
        connection.execute("ALTER TABLE quiz_scores ADD COLUMN topic TEXT")
    except sqlite3.OperationalError:
        pass

    # Save the changes and close the database
    connection.commit()
    connection.close()


# ---------------- MAKING A QUIZ ----------------
def make_quiz(topic, difficulty, count):
    # Asks the AI for questions. Returns two things: (list of questions, error message).
    # One of them is always empty. If the AI is not working, we only return the error.

    # Tell the AI exactly what we want and in which format
    instructions = (
        "You write multiple-choice quizzes for university students. "
        "Reply ONLY with JSON in this format: "
        '{"questions": [{"question": "...", "options": ["A", "B", "C", "D"], "answer": "..."}]}. '
        "Each question has exactly 4 different options, and the answer must be an exact copy of the correct option. "
        "Only one option may be correct. Keep options short."
    )
    request = "Write " + str(count) + " " + difficulty + " questions about: " + topic

    messages = [
        {"role": "system", "content": instructions},
        {"role": "user", "content": request},
    ]

    # Ask Groq (json_mode=True so the reply is JSON)
    reply = chatbot.ask_groq(messages, True)

    # Errors from the chat helper start with "Error:"
    if reply.startswith("Error:"):
        return [], reply

    # Turn the JSON text into Python data
    try:
        data = json.loads(reply)
    except ValueError:
        return [], "The AI sent a broken quiz. Please try again."

    # Keep only the questions that are complete and correct
    questions = clean_questions(data.get("questions", []))

    if len(questions) == 0:
        return [], "The AI could not make questions on that topic. Try a different topic."

    # Never give more than asked for
    return questions[:count], ""


def clean_questions(raw_questions):
    # The AI can make mistakes, so we check every question before using it
    good = []
    for item in raw_questions:
        # Each item must be a dictionary
        if not isinstance(item, dict):
            continue

        question = item.get("question")
        options = item.get("options")
        answer = item.get("answer")

        # Question must be text, options must be a list of 4 different texts
        if not isinstance(question, str) or not isinstance(options, list):
            continue
        all_text = True
        for option in options:
            if not isinstance(option, str):
                all_text = False
        if not all_text:
            continue
        if len(options) != 4 or len(set(options)) != 4:
            continue

        # The answer must be one of the options
        if answer not in options:
            continue

        # Shuffle the options so the answer is not always in the same place
        shuffled = options[:]
        random.shuffle(shuffled)
        good.append({"question": question, "options": shuffled, "answer": answer})
    return good


def save_quiz(db_path, topic, questions):
    # Save the quiz (with answers) in the database and return its id number
    connection = sqlite3.connect(db_path)
    cursor = connection.execute(
        "INSERT INTO quizzes (topic, questions) VALUES (?, ?)",
        (topic, json.dumps(questions)),
    )
    quiz_id = cursor.lastrowid
    connection.commit()
    connection.close()
    return quiz_id


def load_quiz(db_path, quiz_id):
    # Find a saved quiz by its id. Returns (topic, questions) or (None, None)
    connection = sqlite3.connect(db_path)
    row = connection.execute(
        "SELECT topic, questions FROM quizzes WHERE id = ?", (quiz_id,)
    ).fetchone()
    connection.close()

    if row is None:
        return None, None
    return row[0], json.loads(row[1])


def hide_answers(questions):
    # Make a new list WITHOUT the answers, so players cannot cheat
    public_questions = []
    for q in questions:
        public_questions.append({"question": q["question"], "options": q["options"]})
    return public_questions


# ---------------- CHECKING ANSWERS ----------------
def check_answers(questions, user_answers):
    # Start with zero points
    score = 0
    # This list will tell the player which answers were right or wrong
    results = []

    # Go through every question using its position number (0, 1, 2, ...)
    for i in range(len(questions)):
        correct = questions[i]["answer"]

        # Get the player's answer for this question (or "" if they skipped it)
        if i < len(user_answers):
            chosen = user_answers[i]
        else:
            chosen = ""

        # Compare the answers and add a point if correct
        if chosen == correct:
            score = score + 1
            is_correct = True
        else:
            is_correct = False

        # Remember the result for this question
        results.append({"chosen": chosen, "correct": correct, "is_correct": is_correct})

    # Send back the score, the total, and the details
    return {"score": score, "total": len(questions), "results": results}


# ---------------- SCORES ----------------
def save_score(db_path, name, topic, score, total):
    # Open the database
    connection = sqlite3.connect(db_path)
    # Insert one new score. "?" marks keep the data safe (no SQL injection)
    connection.execute(
        "INSERT INTO quiz_scores (name, topic, score, total) VALUES (?, ?, ?, ?)",
        (name, topic, score, total),
    )
    # Save and close
    connection.commit()
    connection.close()


def get_top_scores(db_path, limit):
    # Open the database
    connection = sqlite3.connect(db_path)
    # Best percentage first; if equal, more correct answers first, then the earliest
    rows = connection.execute(
        "SELECT name, topic, score, total FROM quiz_scores "
        "ORDER BY score * 1.0 / total DESC, score DESC, id ASC LIMIT ?",
        (limit,),
    ).fetchall()
    connection.close()

    # Turn each row into a dictionary
    scores = []
    for row in rows:
        scores.append({"name": row[0], "topic": row[1] or "General knowledge", "score": row[2], "total": row[3]})
    return scores


# Small self-check. Run from the SmartBot folder:  python -m modules.quiz
if __name__ == "__main__":
    # Two sample questions, only for this test
    sample = [
        {"question": "2 + 2?", "options": ["3", "4", "5", "6"], "answer": "4"},
        {"question": "Capital of Pakistan?", "options": ["Lahore", "Karachi", "Islamabad", "Quetta"], "answer": "Islamabad"},
    ]
    # All correct answers should give a full score
    assert check_answers(sample, ["4", "Islamabad"])["score"] == 2
    # No answers should give zero
    assert check_answers(sample, [])["score"] == 0
    # A broken AI question (answer not in options) must be removed
    broken = [{"question": "Q?", "options": ["a", "b", "c", "d"], "answer": "z"}]
    assert clean_questions(broken) == []
    print("Quiz self-check passed!")

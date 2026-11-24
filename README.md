# SmartBot

A simple web chatbot with three modules: **General Chat** (Groq AI), **Language Translator**, and **Quiz Assistant** (AI-generated quizzes on any topic).
Built with Python, Flask, HTML, CSS and SQLite (no JavaScript).

## Installation (Windows)

1. Install Python 3.10+ from https://python.org (tick "Add Python to PATH").
2. Open PowerShell in the `SmartBot` folder.
3. Create and turn on a virtual environment:
   ```
   python -m venv venv
   venv\Scripts\activate
   ```
4. Install the libraries:
   ```
   pip install -r requirements.txt
   ```
5. Get a free API key from https://console.groq.com/keys
6. Copy `.env.example` to a new file named `.env` and put your key in it:
   ```
   GROQ_API_KEY=your_real_key
   ```
   Never share or upload `.env`.
7. Start the app:
   ```
   python app.py
   ```
8. Open http://127.0.0.1:5000 in your browser.

The database file `database/smartbot.db` is created automatically on first run.

## How the files connect

```
Browser (templates: base.html + chat.html, translate.html, quiz.html)
      |  HTML forms send data to /chat, /translate, /quiz/start, /quiz/submit
      v
app.py  (Flask routes)
      |-- modules/chatbot.py     -> Groq API (uses key from .env)
      |-- modules/translator.py  -> deep-translator (+ MyMemory backup) + SQLite history
      |-- modules/quiz.py        -> asks chatbot.py for AI questions, checks answers,
                                    SQLite quizzes + scores
      v
database/smartbot.db
```

## Changing the design

All colours and styles are in `templates/base.html`, inside the `<style>` tag.
The colours are at the very top (for example `--button-color`). Change a value there and refresh the page.

## Quick test

```
python -m modules.quiz
```
prints `Quiz self-check passed!`

# ============================================================
# app.py  -  The main file of SmartBot.
# It starts the web server and connects the three pages
# (templates/chat.html, translate.html, quiz.html) with our three Python modules.
# There is no JavaScript: every button is an HTML form that sends
# data here, and Flask sends back the finished page.
# Run it with:  python app.py
# ============================================================

# os helps us build file paths that work on Windows, Mac and Linux
import os

# Flask is the web framework.
# render_template -> builds the HTML page and sends it to the browser
# request         -> reads the form data the browser sent us
# redirect        -> sends the browser to another page
from flask import Flask, render_template, request, redirect

# load_dotenv reads the secret values (like the API key) from the .env file
from dotenv import load_dotenv

# Import our three modules from the "modules" folder
from modules import chatbot
from modules import translator
from modules import quiz

# Read the .env file so os.getenv("GROQ_API_KEY") works later.
# override=True means values in .env win over old ones already on the computer.
load_dotenv(override=True)

# Create the Flask web app (Flask needs this one line to start)
app = Flask(__name__)

# Build the path to the database file: SmartBot/database/smartbot.db
BASE_FOLDER = os.path.dirname(os.path.abspath(__file__))
DATABASE_FOLDER = os.path.join(BASE_FOLDER, "database")
DB_PATH = os.path.join(DATABASE_FOLDER, "smartbot.db")

# Make sure the "database" folder exists (create it if it is missing)
os.makedirs(DATABASE_FOLDER, exist_ok=True)

# Create the database tables if they do not exist yet
translator.create_table(DB_PATH)
quiz.create_table(DB_PATH)

# The chat conversation, kept in memory as a list of messages.
# ponytail: one shared chat that resets when the server restarts; fine for a demo on one computer.
chat_history = []


# ---------------- HOME PAGE ----------------
@app.route("/")
def home():
    # The chat is the first page
    return redirect("/chat")


# ---------------- MODULE 1: GENERAL CHAT ----------------
@app.route("/chat", methods=["GET", "POST"])
def chat():
    # POST means the user pressed "Send"
    if request.method == "POST":
        message = request.form.get("message", "").strip()
        if message != "":
            # Remember the user's message
            chat_history.append({"role": "user", "content": message})
            # Ask the chatbot module for a reply
            reply = chatbot.get_reply(chat_history)
            # Errors get the role "error" so they show in red and are not sent to the AI again
            if reply.startswith("Error:"):
                chat_history.append({"role": "error", "content": reply})
            else:
                chat_history.append({"role": "assistant", "content": reply})
        # Go back to the chat page (so refreshing the page does not send the message twice)
        return redirect("/chat")

    # GET means just show the chat page with all messages
    return render_template("chat.html", messages=chat_history)


@app.route("/chat/new", methods=["POST"])
def new_chat():
    # Delete all messages and start again
    chat_history.clear()
    return redirect("/chat")


# ---------------- MODULE 2: TRANSLATOR ----------------
@app.route("/translate", methods=["GET", "POST"])
def translate():
    # Starting values for an empty page
    text = ""
    source = "auto"
    target = "ur"
    translated = ""
    error = ""

    # POST means the user pressed "Translate"
    if request.method == "POST":
        text = request.form.get("text", "").strip()
        source = request.form.get("source", "auto")
        target = request.form.get("target", "ur")

        # Check the input before translating
        if text == "":
            error = "Please type some text first."
        elif target not in translator.LANGUAGES.values():
            error = "Unknown target language."
        elif source != "auto" and source not in translator.LANGUAGES.values():
            error = "Unknown source language."
        else:
            # Translate and save the result in the history
            result = translator.translate_text(text, source, target)
            if result is None:
                error = "Translation failed. Check your internet connection."
            else:
                translated = result
                translator.save_history(DB_PATH, text, result, source, target)

    # Show the translator page (with the result, if there is one)
    return render_template(
        "translate.html", languages=translator.LANGUAGES,
        text=text, source=source, target=target, translated=translated, error=error,
        history=translator.get_history(DB_PATH, 10),
    )


# ---------------- MODULE 3: QUIZ ----------------
@app.route("/quiz")
def quiz_page():
    # Show the quiz settings form and the leaderboard
    return render_template("quiz.html", scores=quiz.get_top_scores(DB_PATH, 5))


@app.route("/quiz/start", methods=["POST"])
def quiz_start():
    # Read the quiz settings the player chose
    topic = request.form.get("topic", "").strip()[:80]   # at most 80 characters
    difficulty = request.form.get("difficulty", "medium")
    count = request.form.get("count", "5")
    name = request.form.get("name", "").strip()[:30]

    # Only allow the choices we offer (protects against bad input)
    if difficulty not in quiz.DIFFICULTIES:
        difficulty = "medium"
    if count in ["5", "10", "15"]:
        count = int(count)
    else:
        count = 5

    # No topic typed -> ask the AI for general knowledge questions
    if topic == "":
        topic = "General knowledge"

    # Ask the AI to make the quiz. If the AI is not working, show the error.
    questions, error = quiz.make_quiz(topic, difficulty, count)
    if error != "":
        return render_template("quiz.html", error=error, scores=quiz.get_top_scores(DB_PATH, 5))

    # Save the quiz with its answers, so we can check them later
    quiz_id = quiz.save_quiz(DB_PATH, topic, questions)

    # Show the questions WITHOUT the correct answers
    return render_template(
        "quiz.html", quiz_id=quiz_id, topic=topic, name=name,
        questions=quiz.hide_answers(questions), scores=quiz.get_top_scores(DB_PATH, 5),
    )


@app.route("/quiz/submit", methods=["POST"])
def quiz_submit():
    # Read the quiz id and the player's name
    quiz_id = request.form.get("quiz_id")
    name = request.form.get("name", "").strip()[:30]
    if name == "":
        name = "Guest"

    # Find the saved quiz (with the correct answers)
    topic, questions = quiz.load_quiz(DB_PATH, quiz_id)
    if questions is None:
        return redirect("/quiz")

    # Collect the chosen answer for each question (radio buttons are named q0, q1, q2, ...)
    answers = []
    for i in range(len(questions)):
        answers.append(request.form.get("q" + str(i), ""))

    # Check the answers, save the score, and show the results
    result = quiz.check_answers(questions, answers)
    quiz.save_score(DB_PATH, name, topic, result["score"], result["total"])
    return render_template(
        "quiz.html", topic=topic, questions=questions, result=result,
        scores=quiz.get_top_scores(DB_PATH, 5),
    )


# Start the web server only when this file is run directly
if __name__ == "__main__":
    # debug=True shows errors in the browser and restarts on code changes
    app.run(debug=True)

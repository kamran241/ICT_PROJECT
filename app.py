"""SmartBot's web server (Flask). It connects the web page to everything else.

The browser talks to this file through "routes" (web addresses):
  /              -> the chat page
  /api/pdf/      -> upload a PDF        (RAG steps 1-2: cut + save,  kamran/chroma_pdf.py)
  /api/chat/     -> ask a question      (RAG steps 3-4: find + answer, kamran/reterivial.py + kamran/llm.py)
  /api/stt/      -> voice to text       (roshani_saeed/stt.py)
  /api/tts/      -> text to voice       (eman_saeed/tts.py)
  /api/chats/... -> list, open or delete saved chats (kamran/chat_db.py)
"""

from pathlib import Path  # Easy and safe way to work with file and folder paths.
from tempfile import TemporaryDirectory  # A temporary folder that deletes itself when we are done.

from dotenv import load_dotenv  # Reads secret settings (like the Groq API key) from the .env file.
# Flask = the web server. jsonify = send data back as JSON. render_template = send an HTML page.
# request = the data the browser sent us.
from flask import Flask, jsonify, render_template, request
from werkzeug.utils import secure_filename  # Cleans a file name so it is safe to save on disk.

# Our own code, from each team member's folder:
from kamran import chat_db  # Saving and loading chats (SQLite).
from kamran.chroma_pdf import process_pdf  # Reading, cutting and saving a PDF.
from kamran.llm import LLMConfigurationError, LLMRequestError, generate_answer  # The AI answer.
from kamran.reterivial import retrieve_top_k  # Finding the closest PDF pieces.
from roshani_saeed.stt import speech_to_text  # Roshni: voice -> text.
from eman_saeed.tts import text_to_speech  # Emman: text -> voice.
from Waiz_Daniel.routes import study_rescue_bp

# Load the .env file that sits next to this file, so os.getenv("GROQ_API_KEY") works.
load_dotenv(Path(__file__).resolve().with_name(".env"))

app = Flask(__name__)  # Create the web server.
app.config["MAX_CONTENT_LENGTH"] = 25 * 1024 * 1024  # 25 MB upload limit.
app.register_blueprint(study_rescue_bp)
chat_db.init_db()  # Make sure the chat tables exist before the first request.


def read_json(text_field, default_top_k):
    """Validate a JSON body with a non-empty text field and optional top_k. Returns (data, error_response)."""
    # Read the JSON the browser sent. silent=True: return None instead of crashing if it is not JSON.
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):  # It must be a JSON object like {"question": "..."}.
        return None, (jsonify(error="Request body must be a JSON object."), 400)  # 400 = bad request.
    text = payload.get(text_field)  # For example the "question" field.
    if not isinstance(text, str) or not text.strip():  # It must be text, and not empty.
        return None, (jsonify(error=f"A non-empty string '{text_field}' is required."), 400)
    top_k = payload.get("top_k", default_top_k)  # How many PDF pieces to find (optional).
    # top_k must be a whole number of at least 1. (True/False count as numbers in Python, so we block them.)
    if isinstance(top_k, bool) or not isinstance(top_k, int) or top_k < 1:
        return None, (jsonify(error="'top_k' must be a positive integer."), 400)
    # All good: return the cleaned data and "no error".
    return {"text": text.strip(), "top_k": top_k, "chat_id": payload.get("chat_id")}, None


@app.route("/")  # When the browser opens the main address...
def index():
    return render_template("index.html")  # ...send the chat page (templates/index.html).


@app.route("/docs/")  # The help/documentation page.
def docs():
    return render_template("docs.html")


# Upload a PDF: RAG steps 1 and 2 (cut it into pieces and save them in ChromaDB).
@app.route("/api/pdf/", methods=["POST"])  # POST = the browser is sending us data (the file).
def upload_pdf():
    uploaded_file = request.files.get("file")  # The file from the upload form.
    if uploaded_file is None or not uploaded_file.filename:  # No file was chosen.
        return jsonify(error="No file uploaded"), 400
    filename = secure_filename(uploaded_file.filename)  # Remove dangerous characters like "../".
    if not filename.lower().endswith(".pdf"):  # Only PDF files are accepted.
        return jsonify(error="Only PDF files are allowed."), 400

    with TemporaryDirectory() as temp_dir:  # The PDF itself is not kept, only its chunks.
        pdf_path = Path(temp_dir) / filename  # Where to save it for a moment.
        uploaded_file.save(pdf_path)  # Save the uploaded file there.
        try:
            chunks = process_pdf(str(pdf_path))  # Read, cut, embed and save it (kamran/chroma_pdf.py).
        except ValueError as error:  # For example: the PDF has no text (a scanned photo).
            return jsonify(error=str(error)), 400
    # 201 = "created": tell the browser the PDF was indexed and how many pieces were made.
    return jsonify(status="indexed", filename=filename, chunks=chunks), 201


# Speech-to-text: the browser sends a voice recording, we send back the words as text.
@app.route("/api/stt/", methods=["POST"])
def stt():
    audio = request.files.get("audio")  # The recording from the microphone.
    if audio is None:  # Nothing was sent.
        return jsonify(error="No recording was sent."), 400

    with TemporaryDirectory() as temp_dir:  # The recording is deleted after we read it.
        audio_path = Path(temp_dir) / "recording.webm"  # The browser records in .webm format.
        audio.save(audio_path)
        try:
            text = speech_to_text(str(audio_path))  # Roshni's code turns the sound into words.
        except ValueError as error:  # Nothing was said in the recording.
            return jsonify(error=str(error)), 400
    return jsonify(text=text), 200  # 200 = OK. Send the words back; the page puts them in the question box.


# Text-to-speech: the browser sends an answer, we send back a spoken version (.wav).
@app.route("/api/tts/", methods=["POST"])
def tts():
    payload = request.get_json(silent=True) or {}  # The JSON sent by the browser (or empty).
    text = payload.get("text")  # The answer text to read out loud.
    if not isinstance(text, str) or not text.strip():  # It must be non-empty text.
        return jsonify(error="No text was sent."), 400

    with TemporaryDirectory() as temp_dir:  # The sound file is deleted after we send it.
        audio_path = Path(temp_dir) / "answer.wav"
        try:
            text_to_speech(text, audio_path)  # Emman's code: clean the symbols and make the sound file.
        except ValueError as error:  # Only symbols, nothing to say.
            return jsonify(error=str(error)), 400
        sound = audio_path.read_bytes()  # Read the sound file before the folder is deleted.
    # Send the sound to the browser; "audio/wav" tells the browser it is a sound it can play.
    return app.response_class(sound, mimetype="audio/wav")


# Search only (no AI answer): returns the closest PDF pieces. Useful for testing RAG step 3.
@app.route("/api/search/", methods=["POST"])
def search_chunks():
    data, error = read_json("query", 3)  # Expect {"query": "..."}; find 3 pieces by default.
    if error:
        return error
    results = retrieve_top_k(data["text"], data["top_k"])  # RAG step 3: find (kamran/reterivial.py).
    return jsonify(query=data["text"], count=len(results), results=results), 200


# Ask a question: the main RAG route (find the pieces, then let the AI answer).
@app.route("/api/chat/", methods=["POST"])
def chat():
    data, error = read_json("question", 5)  # Expect {"question": "..."}; find 5 pieces by default.
    if error:
        return error
    question, chat_id = data["text"], data["chat_id"]  # chat_id is None for a brand-new chat.
    # If a chat id was sent, it must be a number and that chat must exist. 404 = not found.
    if chat_id is not None and (not isinstance(chat_id, int) or not chat_db.chat_exists(chat_id)):
        return jsonify(error="Chat not found."), 404

    # Load the earlier messages of this chat (empty for a new chat).
    history = chat_db.get_messages(chat_id) if chat_id else []
    # Follow-ups like "explain more" have no keywords, so search with the previous question too.
    previous = [m["content"] for m in history if m["role"] == "user"]  # All earlier questions.
    # RAG step 3: find the closest PDF pieces (kamran/reterivial.py).
    results = retrieve_top_k(f"{previous[-1]} {question}" if previous else question, data["top_k"])

    try:
        # RAG step 4: the AI writes the answer from those pieces (kamran/llm.py).
        answer = generate_answer(question, results, history)
    except LLMConfigurationError as error:  # The Groq API key is missing.
        return jsonify(error=str(error)), 503  # 503 = service not available.
    except LLMRequestError:  # Groq failed (internet, server...).
        app.logger.exception("Groq request failed")  # Write the details in the server log.
        return jsonify(error="The answer service failed. Please try again later."), 502  # 502 = upstream failed.

    # Make the list of sources (file + page) shown under the answer, without duplicates.
    sources = []
    for result in results:
        source = {"source": result["metadata"].get("source"), "page": result["metadata"].get("page")}
        if source not in sources:  # Two pieces from the same page count once.
            sources.append(source)

    # Save only after a successful answer, so failed requests leave no half-chats.
    if chat_id is None:  # First question: make a new chat, titled with this question.
        chat_id = chat_db.create_chat(question)
    chat_db.add_message(chat_id, "user", question)  # Save the question...
    chat_db.add_message(chat_id, "assistant", answer, sources)  # ...and the answer with its sources.
    # Send everything back to the page, which shows the answer and the page chips.
    return jsonify(chat_id=chat_id, question=question, answer=answer, sources=sources), 200


# The chat list for the left sidebar.
@app.route("/api/chats/", methods=["GET"])  # GET = the browser only asks for data.
def list_chats():
    return jsonify(chats=chat_db.list_chats()), 200


# Open one old chat: send all its messages. <int:chat_id> takes the number from the address.
@app.route("/api/chats/<int:chat_id>/", methods=["GET"])
def get_chat(chat_id):
    if not chat_db.chat_exists(chat_id):
        return jsonify(error="Chat not found."), 404
    return jsonify(chat_id=chat_id, messages=chat_db.get_messages(chat_id)), 200


# Delete one chat (and its messages).
@app.route("/api/chats/<int:chat_id>/", methods=["DELETE"])
def delete_chat(chat_id):
    if not chat_db.delete_chat(chat_id):  # False = there was no such chat.
        return jsonify(error="Chat not found."), 404
    return "", 204  # 204 = done, nothing to send back.


# Only runs when you start this file directly (python app.py): start the web server.
if __name__ == "__main__":
    app.run()

from pathlib import Path
from tempfile import TemporaryDirectory

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from werkzeug.utils import secure_filename

from kamran import chat_db
from kamran.chroma_pdf import process_pdf
from kamran.llm import LLMConfigurationError, LLMRequestError, generate_answer
from kamran.reterivial import retrieve_top_k
from roshani_saeed.stt import speech_to_text
from eman_saeed.tts import text_to_speech

load_dotenv(Path(__file__).resolve().with_name(".env"))

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 25 * 1024 * 1024  # 25 MB upload limit.
chat_db.init_db()


def read_json(text_field, default_top_k):
    """Validate a JSON body with a non-empty text field and optional top_k. Returns (data, error_response)."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return None, (jsonify(error="Request body must be a JSON object."), 400)
    text = payload.get(text_field)
    if not isinstance(text, str) or not text.strip():
        return None, (jsonify(error=f"A non-empty string '{text_field}' is required."), 400)
    top_k = payload.get("top_k", default_top_k)
    if isinstance(top_k, bool) or not isinstance(top_k, int) or top_k < 1:
        return None, (jsonify(error="'top_k' must be a positive integer."), 400)
    return {"text": text.strip(), "top_k": top_k, "chat_id": payload.get("chat_id")}, None


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/docs/")
def docs():
    return render_template("docs.html")


@app.route("/api/pdf/", methods=["POST"])
def upload_pdf():
    uploaded_file = request.files.get("file")
    if uploaded_file is None or not uploaded_file.filename:
        return jsonify(error="No file uploaded"), 400
    filename = secure_filename(uploaded_file.filename)
    if not filename.lower().endswith(".pdf"):
        return jsonify(error="Only PDF files are allowed."), 400

    with TemporaryDirectory() as temp_dir:  # The PDF itself is not kept, only its chunks.
        pdf_path = Path(temp_dir) / filename
        uploaded_file.save(pdf_path)
        try:
            chunks = process_pdf(str(pdf_path))
        except ValueError as error:
            return jsonify(error=str(error)), 400
    return jsonify(status="indexed", filename=filename, chunks=chunks), 201


# Speech-to-text: the browser sends a voice recording, we send back the words as text.
@app.route("/api/stt/", methods=["POST"])
def stt():
    audio = request.files.get("audio")
    if audio is None:
        return jsonify(error="No recording was sent."), 400

    with TemporaryDirectory() as temp_dir:  # The recording is deleted after we read it.
        audio_path = Path(temp_dir) / "recording.webm"
        audio.save(audio_path)
        try:
            text = speech_to_text(str(audio_path))
        except ValueError as error:  # Nothing was said in the recording.
            return jsonify(error=str(error)), 400
    return jsonify(text=text), 200


# Text-to-speech: the browser sends an answer, we send back a spoken version (.wav).
@app.route("/api/tts/", methods=["POST"])
def tts():
    payload = request.get_json(silent=True) or {}
    text = payload.get("text")
    if not isinstance(text, str) or not text.strip():
        return jsonify(error="No text was sent."), 400

    with TemporaryDirectory() as temp_dir:  # The sound file is deleted after we send it.
        audio_path = Path(temp_dir) / "answer.wav"
        try:
            text_to_speech(text, audio_path)
        except ValueError as error:  # Only symbols, nothing to say.
            return jsonify(error=str(error)), 400
        sound = audio_path.read_bytes()
    return app.response_class(sound, mimetype="audio/wav")


@app.route("/api/search/", methods=["POST"])
def search_chunks():
    data, error = read_json("query", 3)
    if error:
        return error
    results = retrieve_top_k(data["text"], data["top_k"])
    return jsonify(query=data["text"], count=len(results), results=results), 200


@app.route("/api/chat/", methods=["POST"])
def chat():
    data, error = read_json("question", 5)
    if error:
        return error
    question, chat_id = data["text"], data["chat_id"]
    if chat_id is not None and (not isinstance(chat_id, int) or not chat_db.chat_exists(chat_id)):
        return jsonify(error="Chat not found."), 404

    history = chat_db.get_messages(chat_id) if chat_id else []
    # Follow-ups like "explain more" have no keywords, so search with the previous question too.
    previous = [m["content"] for m in history if m["role"] == "user"]
    results = retrieve_top_k(f"{previous[-1]} {question}" if previous else question, data["top_k"])

    try:
        answer = generate_answer(question, results, history)
    except LLMConfigurationError as error:
        return jsonify(error=str(error)), 503
    except LLMRequestError:
        app.logger.exception("Groq request failed")
        return jsonify(error="The answer service failed. Please try again later."), 502

    sources = []
    for result in results:
        source = {"source": result["metadata"].get("source"), "page": result["metadata"].get("page")}
        if source not in sources:
            sources.append(source)

    # Save only after a successful answer, so failed requests leave no half-chats.
    if chat_id is None:
        chat_id = chat_db.create_chat(question)
    chat_db.add_message(chat_id, "user", question)
    chat_db.add_message(chat_id, "assistant", answer, sources)
    return jsonify(chat_id=chat_id, question=question, answer=answer, sources=sources), 200


@app.route("/api/chats/", methods=["GET"])
def list_chats():
    return jsonify(chats=chat_db.list_chats()), 200


@app.route("/api/chats/<int:chat_id>/", methods=["GET"])
def get_chat(chat_id):
    if not chat_db.chat_exists(chat_id):
        return jsonify(error="Chat not found."), 404
    return jsonify(chat_id=chat_id, messages=chat_db.get_messages(chat_id)), 200


@app.route("/api/chats/<int:chat_id>/", methods=["DELETE"])
def delete_chat(chat_id):
    if not chat_db.delete_chat(chat_id):
        return jsonify(error="Chat not found."), 404
    return "", 204


if __name__ == "__main__":
    app.run()

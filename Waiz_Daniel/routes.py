import sqlite3
import uuid
from pathlib import Path

import pymupdf as fitz
from flask import (
    Blueprint,
    current_app,
    jsonify,
    render_template,
    request,
    send_from_directory,
    url_for,
)
from werkzeug.utils import secure_filename

from . import ai_tutor
from .database import (
    add_topic,
    add_uploaded_file,
    delete_topic,
    get_profile,
    get_study_sessions,
    get_uploaded_file,
    list_preparation_items,
    list_topics,
    list_uploaded_files,
    save_profile,
    save_preparation_items,
    save_study_sessions,
    update_topic,
)
from .planner import build_schedule, dynamically_reschedule


UPLOADS_DIRECTORY = Path(__file__).resolve().parent / "uploads"
MAX_UPLOAD_SIZE = 15 * 1024 * 1024
MAX_EXTRACTED_TEXT = 200_000
ALLOWED_FILE_TYPES = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".txt": "text/plain",
    ".md": "text/markdown",
    ".csv": "text/csv",
}


class UploadValidationError(ValueError):
    pass


class SelectedFilesError(ValueError):
    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.status_code = status_code


study_rescue_bp = Blueprint(
    "study_rescue",
    __name__,
    template_folder="templates",
    static_folder="static",
    url_prefix="/study-rescue",
)


@study_rescue_bp.route("/")
def study_rescue_dashboard():
    return render_template(
        "study_rescue.html",
        ai_configured=ai_tutor.is_configured(),
    )


def _extract_uploaded_text(extension, file_bytes):
    if extension == ".pdf":
        try:
            with fitz.open(stream=file_bytes, filetype="pdf") as document:
                if document.needs_pass:
                    raise UploadValidationError(
                        "Password-protected PDFs are not supported. Upload an unlocked copy."
                    )
                extracted = "\n\n".join(page.get_text("text") for page in document)
        except UploadValidationError:
            raise
        except (fitz.FileDataError, fitz.EmptyFileError, ValueError) as error:
            raise UploadValidationError(
                "The PDF could not be read. Check that it is a valid, unencrypted PDF."
            ) from error
        return ai_tutor.normalize_note_text(extracted[:MAX_EXTRACTED_TEXT])
    if extension in {".txt", ".md", ".csv"}:
        return file_bytes.decode("utf-8-sig", errors="replace")[:MAX_EXTRACTED_TEXT]
    return ""


def _public_file_record(uploaded_file):
    record = {
        key: uploaded_file[key]
        for key in (
            "id",
            "original_filename",
            "extension",
            "content_type",
            "file_size",
            "uploaded_at",
        )
    }
    record["extracted_chars"] = len(uploaded_file["extracted_text"])
    record["preview_url"] = url_for(
        "study_rescue.file_preview", file_id=uploaded_file["id"]
    )
    return record


def _resolve_selected_files(file_ids):
    if not isinstance(file_ids, list) or not file_ids:
        raise SelectedFilesError("Select at least one uploaded note or image.")
    if len(file_ids) > 5:
        raise SelectedFilesError("Select no more than five uploads at a time.")

    selected_ids = []
    for file_id in file_ids:
        if isinstance(file_id, bool) or not isinstance(file_id, (int, str)):
            raise SelectedFilesError("Selected file IDs must be valid numbers.")
        if isinstance(file_id, str) and not file_id.strip().isdigit():
            raise SelectedFilesError("Selected file IDs must be valid numbers.")
        try:
            parsed_id = int(file_id)
        except ValueError:
            raise SelectedFilesError("Selected file IDs must be valid numbers.") from None
        if parsed_id <= 0:
            raise SelectedFilesError("Selected file IDs must be positive.")
        if parsed_id not in selected_ids:
            selected_ids.append(parsed_id)

    selected_files = [get_uploaded_file(file_id) for file_id in selected_ids]
    if any(uploaded_file is None for uploaded_file in selected_files):
        raise SelectedFilesError(
            "One or more selected uploads could not be found.", status_code=404
        )

    for uploaded_file in selected_files:
        if uploaded_file["extension"] in {".png", ".jpg", ".jpeg", ".webp"}:
            image_path = UPLOADS_DIRECTORY / uploaded_file["stored_filename"]
            if not image_path.is_file():
                raise SelectedFilesError(
                    f"The selected image '{uploaded_file['original_filename']}' is unavailable.",
                    status_code=404,
                )
    return selected_ids, selected_files


@study_rescue_bp.route("/api/files", methods=["GET", "POST"])
def files():
    if request.method == "GET":
        uploaded_files = list_uploaded_files()
        for uploaded_file in uploaded_files:
            uploaded_file["preview_url"] = url_for(
                "study_rescue.file_preview", file_id=uploaded_file["id"]
            )
        return jsonify(files=uploaded_files), 200

    upload = request.files.get("file")
    if upload is None or not upload.filename:
        return jsonify(error="Choose a file to upload."), 400

    original_filename = secure_filename(upload.filename)
    extension = Path(original_filename).suffix.lower()
    if not original_filename or extension not in ALLOWED_FILE_TYPES:
        return jsonify(
            error="Supported files are PDF, PNG, JPG, JPEG, WEBP, TXT, MD, and CSV."
        ), 400

    file_bytes = upload.stream.read(MAX_UPLOAD_SIZE + 1)
    if len(file_bytes) > MAX_UPLOAD_SIZE:
        return jsonify(error="Files must be 15 MB or smaller."), 413
    if not file_bytes:
        return jsonify(error="The selected file is empty."), 400

    try:
        extracted_text = _extract_uploaded_text(extension, file_bytes)
    except UploadValidationError as error:
        return jsonify(error=str(error)), 400

    stored_filename = f"{uuid.uuid4().hex}{extension}"
    stored_path = UPLOADS_DIRECTORY / stored_filename
    try:
        UPLOADS_DIRECTORY.mkdir(parents=True, exist_ok=True)
        with stored_path.open("xb") as stored_file:
            stored_file.write(file_bytes)
        saved = add_uploaded_file(
            original_filename=original_filename,
            stored_filename=stored_filename,
            extension=extension,
            content_type=ALLOWED_FILE_TYPES[extension],
            file_size=len(file_bytes),
            extracted_text=extracted_text,
        )
    except (OSError, sqlite3.Error):
        try:
            stored_path.unlink(missing_ok=True)
        except OSError:
            current_app.logger.exception("Could not remove an incomplete Study Rescue upload.")
        current_app.logger.exception("Could not persist a Study Rescue upload.")
        return jsonify(error="The upload could not be saved. Please try again."), 500

    return jsonify(file=_public_file_record(saved)), 201


@study_rescue_bp.route("/api/files/<int:file_id>", methods=["GET"])
def file_details(file_id):
    uploaded_file = get_uploaded_file(file_id)
    if uploaded_file is None:
        return jsonify(error="Uploaded file not found."), 404
    return jsonify(
        file=_public_file_record(uploaded_file),
        extracted_text=uploaded_file["extracted_text"],
    ), 200


@study_rescue_bp.route("/api/files/<int:file_id>/preview", methods=["GET"])
def file_preview(file_id):
    uploaded_file = get_uploaded_file(file_id)
    if uploaded_file is None:
        return jsonify(error="Uploaded file not found."), 404
    stored_filename = uploaded_file["stored_filename"]
    if Path(stored_filename).name != stored_filename:
        return jsonify(error="The uploaded file path is invalid."), 400
    return send_from_directory(
        UPLOADS_DIRECTORY,
        stored_filename,
        mimetype=uploaded_file["content_type"],
        as_attachment=False,
        conditional=True,
    )


@study_rescue_bp.route("/api/files/<int:file_id>/preparation", methods=["GET"])
def preparation_items(file_id):
    if get_uploaded_file(file_id) is None:
        return jsonify(error="Uploaded file not found."), 404
    return jsonify(items=list_preparation_items(file_id)), 200


@study_rescue_bp.route("/api/files/<int:file_id>/prepare", methods=["POST"])
def prepare_from_file(file_id):
    uploaded_file = get_uploaded_file(file_id)
    if uploaded_file is None:
        return jsonify(error="Uploaded file not found."), 404
    try:
        result = ai_tutor.generate_preparation_items(uploaded_file, list_topics())
        result["items"] = save_preparation_items(file_id, result["items"])
    except ai_tutor.StudyAIError as error:
        return jsonify(error=str(error)), 502
    return jsonify(**result), 200


@study_rescue_bp.route("/api/preparation/generate", methods=["POST"])
def generate_preparation():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="A JSON object is required."), 400
    try:
        _, selected_files = _resolve_selected_files(data.get("file_ids"))
    except SelectedFilesError as error:
        return jsonify(error=str(error)), error.status_code

    topics = list_topics()
    try:
        generated = [
            (
                uploaded_file,
                ai_tutor.generate_preparation_items(uploaded_file, topics),
            )
            for uploaded_file in selected_files
        ]
        saved_items = []
        providers = []
        warnings = []
        for uploaded_file, result in generated:
            if result["provider"] not in providers:
                providers.append(result["provider"])
            for warning in result["warnings"]:
                if warning not in warnings:
                    warnings.append(warning)
            for item in save_preparation_items(
                uploaded_file["id"], result["items"]
            ):
                item["source_filename"] = uploaded_file["original_filename"]
                saved_items.append(item)
    except ai_tutor.StudyAIError as error:
        return jsonify(error=str(error)), 502
    return jsonify(
        items=saved_items,
        provider=", ".join(providers),
        warnings=warnings,
    ), 200


@study_rescue_bp.route("/api/ai", methods=["POST"])
def study_ai():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="A JSON object is required."), 400

    try:
        selected_ids, selected_files = _resolve_selected_files(data.get("file_ids"))
    except SelectedFilesError as error:
        return jsonify(error=str(error)), error.status_code

    mode = str(data.get("mode", "")).strip().lower()
    try:
        result = ai_tutor.answer_from_notes(
            mode=mode,
            files=selected_files,
            message=data.get("message", ""),
            syllabus_topics=list_topics(),
            preparation_items=[
                item
                for file_id in selected_ids
                for item in list_preparation_items(file_id)
            ],
            quiz_context=data.get("quiz_context", ""),
        )
    except ValueError as error:
        return jsonify(error=str(error)), 400
    except ai_tutor.StudyAIError as error:
        return jsonify(error=str(error)), 502
    return jsonify(**result), 200


@study_rescue_bp.route("/api/dashboard", methods=["GET"])
def dashboard():
    profile = get_profile()
    topics = list_topics()
    schedule = build_schedule(profile, topics)
    save_study_sessions(schedule)
    return jsonify(
        profile=profile,
        topics=topics,
        schedule=schedule,
        sessions=get_study_sessions(),
    )


@study_rescue_bp.route("/api/profile", methods=["POST", "PUT"])
def profile():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="A JSON object is required."), 400
    try:
        return jsonify(profile=save_profile(data)), 200
    except (TypeError, ValueError):
        return jsonify(error="Profile values are invalid."), 400


@study_rescue_bp.route("/api/topics", methods=["GET", "POST"])
def topics():
    if request.method == "GET":
        return jsonify(topics=list_topics()), 200

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="A JSON object is required."), 400
    name = str(data.get("name", "")).strip()
    if not name:
        return jsonify(error="Topic name is required."), 400
    try:
        topic = add_topic(data)
    except (KeyError, TypeError, ValueError):
        return jsonify(error="Topic values are invalid."), 400
    return jsonify(topic=topic), 201


@study_rescue_bp.route("/api/topics/<int:topic_id>", methods=["PUT", "DELETE"])
def topic(topic_id):
    if request.method == "DELETE":
        if not delete_topic(topic_id):
            return jsonify(error="Topic not found."), 404
        return "", 204

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="A JSON object is required."), 400
    try:
        updated = update_topic(topic_id, data)
    except (TypeError, ValueError):
        return jsonify(error="Topic values are invalid."), 400
    if updated is None:
        return jsonify(error="Topic not found."), 404
    return jsonify(topic=updated), 200


@study_rescue_bp.route("/api/recalculate", methods=["POST"])
def recalculate():
    data = request.get_json(silent=True) or {}
    profile = get_profile()
    topics = list_topics()
    completed_hours = data.get("completed_hours")
    try:
        schedule = dynamically_reschedule(profile, topics, completed_hours)
    except (TypeError, ValueError):
        return jsonify(error="Completed hours must be numeric."), 400
    save_study_sessions(schedule)
    return jsonify(
        profile=profile,
        topics=topics,
        schedule=schedule,
        sessions=get_study_sessions(),
    ), 200

from pathlib import Path  # Helps create and combine file paths safely.
from tempfile import TemporaryDirectory  # Creates a temporary folder that is removed when finished.

from flask import Flask, jsonify, render_template, request  # Flask tools for routes, pages, and API responses.
from werkzeug.utils import secure_filename  # Makes an uploaded filename safe to use.

from kamran.chroma_pdf import process_pdf  # Runs the PDF extraction, embedding, and storage steps.
from kamran.reterivial import retrieve_top_k

# Create the Flask application.
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 25 * 1024 * 1024  # Limit uploaded files to 25 MB.


# Show the HTML page when someone visits the website's home address.
@app.route("/")
def index():
    return render_template("index.html")  # Load and display the upload page.


# Accept PDF uploads sent to this API address.
@app.route("/api/pdf/", methods=["POST"])
def upload_pdf():
    uploaded_file = request.files.get("file")  # Read the uploaded file named "file".
    if uploaded_file is None or not uploaded_file.filename:
        return jsonify(error="No file uploaded"), 400  # Tell the caller they did not provide a file.

    filename = secure_filename(uploaded_file.filename)  # Clean the filename before using it.
    if not filename.lower().endswith(".pdf"):
        return jsonify(error="Only PDF files are allowed."), 400  # Reject files that are not PDFs.

    # Make a temporary folder for this upload; it is removed when this block ends.
    with TemporaryDirectory() as temp_dir:
        pdf_path = Path(temp_dir) / filename  # Make the full path for the temporary PDF file.
        uploaded_file.save(pdf_path)  # Save the uploaded PDF to that path.
        try:
            process_pdf(str(pdf_path))  # Extract text, create embeddings, and save them in ChromaDB.
        except ValueError as error:
            return jsonify(error=str(error)), 400  # Return a client error if the PDF has no usable text.

    return jsonify(status="indexed", filename=filename), 201  # Confirm that processing finished successfully.


# Search stored PDF chunks using a text query.
@app.route("/api/search/", methods=["POST"])
def search_chunks():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify(error="Request body must be a JSON object."), 400

    query = payload.get("query")
    if not isinstance(query, str) or not query.strip():
        return jsonify(error="A non-empty string 'query' is required."), 400

    top_k = payload.get("top_k", 3)
    if isinstance(top_k, bool) or not isinstance(top_k, int) or top_k < 1:
        return jsonify(error="'top_k' must be a positive integer."), 400

    results = retrieve_top_k(query, top_k)
    return jsonify(query=query, count=len(results), results=results), 200


# Start Flask's development server when this file is run directly.
if __name__ == "__main__":
    app.run()  # Run the API locally.
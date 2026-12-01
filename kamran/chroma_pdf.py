import hashlib  # Creates stable hashes for PDF-derived chunk IDs.
import os  # Provides path and filename utilities.
from functools import lru_cache

import fitz  # Provides PDF opening and page-text extraction.
import chromadb  # Provides the persistent vector database client.
import pymupdf  # Imports PyMuPDF's package namespace.
from sentence_transformers import SentenceTransformer  # Loads text embedding models.


# Create persistent ChromaDB client
client = chromadb.PersistentClient(path="./chroma_db")  # Opens or creates the database folder.


collection = client.get_or_create_collection(  # Opens the collection or creates it if missing.
    name="pdf_documents",  # Selects the collection that holds PDF chunks.
    configuration={"hnsw": {"space": "cosine"}}  # Uses cosine distance for vector search.
)  # Finishes configuring the collection.

# Extract text from PDF files.

def extract_pdf_text(pdf_path):  # Returns extracted text and page numbers for a PDF.
    pages = []  # Stores text from each page that contains extractable text.
    with fitz.open(pdf_path) as pdf:  # Opens the PDF and closes it automatically afterward.
        for page_number, page in enumerate(pdf):  # Iterates through every page with a zero-based index.
            text = page.get_text()  # Extracts text from the current page.

            if text.strip():  # Skips pages that contain only whitespace or no text.
                pages.append({  # Saves this page's text and its human-readable page number.
                    "text": text,  # Stores the extracted page text.
                    "page_number": page_number + 1  # Converts the index to a one-based page number.
                })  # Finishes adding this page to the result.

    return pages  # Returns all pages after the PDF has been fully processed.


# split the text into chunks

def split_text_into_chunks(text,chunk_size=500,overlap = 50):  # Breaks text into overlapping pieces.
    chunks = []  # Stores the non-empty text chunks.
    start = 0  # Marks the first character of the next chunk.

    while start < len(text):  # Continues until all characters have been considered.
        end = start + chunk_size  # Calculates the end position for this chunk.
        chunk = text[start:end].strip()  # Extracts and trims the current text range.

        if chunk:  # Keeps only chunks that contain non-whitespace text.
            chunks.append(chunk)  # Adds this chunk to the output.

        start += chunk_size - overlap  # Advances while preserving the requested overlap.

    return chunks  # Returns all generated chunks.


# generate embeddings

@lru_cache(maxsize=1)
def _get_embedding_model(model_name: str) -> SentenceTransformer:
    return SentenceTransformer(model_name)


def generate_embeddings(chunks, model_name="all-MiniLM-L6-v2"):  # Converts text chunks into vectors.
    model = _get_embedding_model(model_name)  # Reuse the model for document and query embeddings.
    embeddings =  model.encode(chunks)  # Encodes each chunk as a numeric vector.
    return embeddings.tolist()  # Converts vectors to regular lists accepted by ChromaDB.

# store embeddings in chromadb

def store_in_chromadb(chunks,embeddings,pdf_path,pages):  # Stores chunks, vectors, and metadata.
    file_name = os.path.basename(pdf_path)  # Extracts the PDF's filename for metadata.

    # Create stable chunk IDs using the PDF's content hash.
    file_hash = hashlib.sha256(  # Starts a SHA-256 hash calculation.
        open(pdf_path, "rb").read()  # Reads the PDF bytes as the hash input.
    ).hexdigest()  # Converts the hash to a hexadecimal string.

    ids = []  # Stores the unique ID for each chunk.
    metadata = []  # Stores source and page details for each chunk.

    for i, chunk in enumerate(chunks):  # Pairs each chunk with its zero-based index.
        chunk_id = f"{file_hash}_{i}"  # Builds a stable ID from the PDF hash and chunk index.

        ids.append(chunk_id)  # Adds this chunk's ID to the batch.

        metadata.append({  # Creates metadata associated with this chunk.
            "source":file_name,  # Records the PDF filename.
            "page":pages[i]  # Records the page number containing the chunk.
        })  # Adds the metadata dictionary to the batch.

    collection.upsert(  # Inserts new records or updates records with matching IDs.
        ids=ids,  # Supplies the stable record IDs.
        documents=chunks,  # Supplies the original text chunks.
        embeddings=embeddings,  # Supplies the corresponding vectors.
        metadatas=metadata  # Supplies source and page information.
    )  # Completes the database write.

    print(f"Stored {len(chunks)} chunks in ChromaDB!")  # Reports how many chunks were stored.


# STEP 5: Process uploaded PDF
def process_pdf(pdf_path):  # Extracts, chunks, embeds, and stores one PDF.

    # Extract PDF text
    pages = extract_pdf_text(pdf_path)  # Gets text and page numbers from the PDF.

    all_chunks = []  # Collects chunks from all text-bearing pages.
    all_page_numbers = []  # Tracks the source page for each chunk.

    # Split every page into chunks
    for page in pages:  # Processes each extracted page.

        chunks = split_text_into_chunks(page["text"])  # Splits this page's text into smaller pieces.

        all_chunks.extend(chunks)  # Adds this page's chunks to the full document list.

        for chunk in chunks:  # Visits each chunk to record its source page.
            all_page_numbers.append(page["page_number"])  # Associates this chunk with its page.

    if not all_chunks:  # Checks whether any page produced usable text.
        raise ValueError("No extractable text found in this PDF.")  # Reports that the PDF has no text.

    # Generate embeddings
    embeddings = generate_embeddings(all_chunks)  # Converts every chunk into a vector.

    # Store in ChromaDB
    store_in_chromadb(  # Writes text, vectors, and metadata to the collection.
        all_chunks,  # Provides all chunks extracted from the PDF.
        embeddings,  # Provides the matching chunk vectors.
        pdf_path,  # Provides the PDF path used for source metadata and IDs.
        all_page_numbers  # Provides each chunk's original page number.
    )  # Completes processing and storage for this PDF.



# Main function
if __name__ == "__main__":  # Runs this block only when the file is executed directly.

    pdf_path = "2-THRIVE BELONGING INDEX (TBI).pdf"  # Selects the PDF to process.

    process_pdf(pdf_path)  # Indexes the PDF in ChromaDB.
import json
import os
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

import pymupdf
from flask import Flask

from . import ai_tutor, database, routes


MODULE_DIRECTORY = Path(__file__).resolve().parent


class StudyRescueFeatureTests(unittest.TestCase):
    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory(dir=MODULE_DIRECTORY)
        self.test_directory = Path(self.temporary_directory.name)
        self.original_database_path = database.DATABASE_PATH
        self.original_uploads_directory = routes.UPLOADS_DIRECTORY
        self.original_ai_uploads_directory = ai_tutor.UPLOADS_DIRECTORY
        database.DATABASE_PATH = str(self.test_directory / "test.db")
        routes.UPLOADS_DIRECTORY = self.test_directory / "uploads"
        ai_tutor.UPLOADS_DIRECTORY = routes.UPLOADS_DIRECTORY

        app = Flask(__name__)
        app.register_blueprint(routes.study_rescue_bp)
        app.config["TESTING"] = True
        self.client = app.test_client()

    def tearDown(self):
        database.DATABASE_PATH = self.original_database_path
        routes.UPLOADS_DIRECTORY = self.original_uploads_directory
        ai_tutor.UPLOADS_DIRECTORY = self.original_ai_uploads_directory
        self.temporary_directory.cleanup()

    def upload(self, name, content):
        return self.client.post(
            "/study-rescue/api/files",
            data={"file": (BytesIO(content), name)},
            content_type="multipart/form-data",
        )

    def test_text_upload_persists_extracted_content(self):
        response = self.upload("week-1.md", b"\xef\xbb\xbfLinear algebra notes")

        self.assertEqual(response.status_code, 201)
        file_id = response.json["file"]["id"]
        details = self.client.get(f"/study-rescue/api/files/{file_id}")
        self.assertEqual(details.json["extracted_text"], "Linear algebra notes")
        stored_file = database.get_uploaded_file(file_id)
        stored_path = routes.UPLOADS_DIRECTORY / stored_file["stored_filename"]
        self.assertTrue(stored_path.is_file())
        self.assertNotEqual(stored_file["stored_filename"], "week-1.md")

    def test_pdf_upload_extracts_text(self):
        document = pymupdf.open()
        page = document.new_page()
        page.insert_text((72, 72), "Exam syllabus")
        pdf_bytes = document.tobytes()
        document.close()

        response = self.upload("syllabus.pdf", pdf_bytes)

        self.assertEqual(response.status_code, 201)
        details = self.client.get(
            f"/study-rescue/api/files/{response.json['file']['id']}"
        )
        self.assertIn("Exam syllabus", details.json["extracted_text"])

    def test_pdf_upload_normalizes_wrapped_words_for_notes_viewer(self):
        document = pymupdf.open()
        page = document.new_page()
        page.insert_text((72, 72), "Computer net-")
        page.insert_text((72, 90), "works use routers.")
        pdf_bytes = document.tobytes()
        document.close()

        uploaded = self.upload("network-notes.pdf", pdf_bytes)
        details = self.client.get(
            f"/study-rescue/api/files/{uploaded.json['file']['id']}"
        )

        self.assertEqual(uploaded.status_code, 201)
        self.assertIn("Computer networks use routers.", details.json["extracted_text"])

    def test_image_preview_and_unsupported_upload(self):
        image_bytes = (
            b"\x89PNG\r\n\x1a\n"
            b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x02\x00\x00\x00\x90wS\xde"
            b"\x00\x00\x00\x0cIDAT\x08\xd7c\xf8\xcf\xc0\x00\x00\x03\x01\x01\x00"
            b"\xc9\xfe\x92\xef\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        upload_response = self.upload("diagram.png", image_bytes)
        self.assertEqual(upload_response.status_code, 201)
        preview = self.client.get(upload_response.json["file"]["preview_url"])
        self.assertEqual(preview.status_code, 200)
        self.assertEqual(preview.mimetype, "image/png")
        preview.close()

        unsupported = self.upload("archive.zip", b"not supported")
        self.assertEqual(unsupported.status_code, 400)

    def test_invalid_pdf_is_rejected(self):
        response = self.upload("broken.pdf", b"not a PDF")
        self.assertEqual(response.status_code, 400)
        self.assertIn("PDF could not be read", response.json["error"])

    def test_preparation_items_update_in_place(self):
        file_id = database.add_uploaded_file(
            "notes.txt", "test.txt", ".txt", "text/plain", 5, "notes"
        )["id"]
        database.save_preparation_items(
            file_id, [{"title": "Review", "description": "First version"}]
        )
        updated = database.save_preparation_items(
            file_id, [{"title": "Review", "description": "Updated version"}]
        )

        self.assertEqual(len(updated), 1)
        self.assertEqual(updated[0]["description"], "Updated version")

    def test_online_search_uses_web_search_and_quiz_does_not(self):
        uploaded_file = {
            "extension": ".txt",
            "original_filename": "notes.txt",
            "extracted_text": "Photosynthesis uses light energy.",
            "stored_filename": "notes.txt",
            "content_type": "text/plain",
        }
        with patch.dict(os.environ, {"OPENAI_API_KEY": "test-key"}):
            with patch("openai.OpenAI") as openai_client:
                openai_client.return_value.responses.create.return_value.output_text = "Answer"
                search_answer = ai_tutor.answer_from_notes(
                    "search", [uploaded_file], "Give an example", [], []
                )
                search_call = openai_client.return_value.responses.create.call_args
                quiz_answer = ai_tutor.answer_from_notes(
                    "quiz",
                    [uploaded_file],
                    "",
                    [{"name": "unselected syllabus topic"}],
                    [{"title": "unselected prep item", "description": "Not quiz source"}],
                )
                quiz_call = openai_client.return_value.responses.create.call_args

        self.assertEqual(search_answer["answer"], "Answer")
        self.assertEqual(search_answer["provider"], "OpenAI")
        self.assertEqual(search_call.kwargs["tools"], [{"type": "web_search"}])
        self.assertEqual(quiz_answer["answer"], "Answer")
        self.assertEqual(quiz_answer["provider"], "OpenAI")
        self.assertNotIn("tools", quiz_call.kwargs)
        self.assertIn("uploaded study sources only", quiz_call.kwargs["instructions"])
        self.assertIn("Photosynthesis", quiz_call.kwargs["input"][0]["content"][0]["text"])
        self.assertNotIn("unselected syllabus topic", quiz_call.kwargs["input"][0]["content"][0]["text"])
        self.assertNotIn("unselected prep item", quiz_call.kwargs["input"][0]["content"][0]["text"])

    def test_missing_api_keys_use_local_fallback(self):
        uploaded = self.upload("notes.txt", b"Class notes")
        file_id = uploaded.json["file"]["id"]
        with patch.dict(
            os.environ, {"OPENAI_API_KEY": "", "GROQ_API_KEY": ""}
        ):
            response = self.client.post(
                "/study-rescue/api/ai",
                json={"mode": "teach", "file_ids": [file_id], "message": "Explain this"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["provider"], "Local extractive")
        self.assertIn("direct excerpts", response.json["answer"])
        self.assertTrue(any("OPENAI_API_KEY" in item for item in response.json["warnings"]))
        self.assertTrue(any("GROQ_API_KEY" in item for item in response.json["warnings"]))

    def test_dashboard_renders_upload_and_ai_actions(self):
        with patch.dict(os.environ, {"OPENAI_API_KEY": ""}):
            response = self.client.get("/study-rescue/")
        page = response.get_data(as_text=True)

        self.assertEqual(response.status_code, 200)
        self.assertIn('id="upload-form"', page)
        self.assertIn('data-ai-mode="teach"', page)
        self.assertIn('data-ai-mode="search"', page)
        self.assertIn('data-ai-mode="quiz"', page)
        self.assertIn("No usable OpenAI or Groq key is configured", page)

    def test_selected_image_is_sent_as_vision_input(self):
        image_bytes = b"study image data"
        uploaded = self.upload("diagram.webp", image_bytes)
        file_id = uploaded.json["file"]["id"]
        with patch.dict(os.environ, {"OPENAI_API_KEY": "test-key"}):
            with patch("openai.OpenAI") as openai_client:
                openai_client.return_value.responses.create.return_value.output_text = "Image analysis"
                response = self.client.post(
                    "/study-rescue/api/ai",
                    json={"mode": "teach", "file_ids": [file_id], "message": "Explain this image"},
                )
                request_arguments = openai_client.return_value.responses.create.call_args.kwargs

        self.assertEqual(response.status_code, 200)
        image_input = request_arguments["input"][0]["content"][1]
        self.assertEqual(image_input["type"], "input_image")
        self.assertTrue(image_input["image_url"].startswith("data:image/webp;base64,"))

    def test_prepare_route_saves_generated_items(self):
        uploaded = self.upload("notes.txt", b"Cell structure")
        file_id = uploaded.json["file"]["id"]
        generated = {
            "items": [{"title": "Review cells", "description": "Label each structure."}],
            "provider": "Local extractive",
            "warnings": [],
        }
        with patch.object(ai_tutor, "generate_preparation_items", return_value=generated):
            response = self.client.post(f"/study-rescue/api/files/{file_id}/prepare")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["provider"], "Local extractive")
        self.assertEqual(response.json["items"][0]["title"], "Review cells")
        self.assertEqual(database.list_preparation_items(file_id)[0]["description"], "Label each structure.")

    def test_prep_generation_uses_all_checked_files(self):
        first = self.upload("lecture-one.txt", b"Computer networks")
        second = self.upload("lecture-two.md", b"Routing protocols")
        first_id = first.json["file"]["id"]
        second_id = second.json["file"]["id"]
        with patch.object(
            ai_tutor,
            "generate_preparation_items",
            side_effect=[
                {
                    "items": [{"title": "Review networks", "description": "Review the notes."}],
                    "provider": "OpenAI",
                    "warnings": [],
                },
                {
                    "items": [{"title": "Review routing", "description": "Compare protocols."}],
                    "provider": "Groq",
                    "warnings": [],
                },
            ],
        ) as generate:
            response = self.client.post(
                "/study-rescue/api/preparation/generate",
                json={"file_ids": [first_id, second_id]},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["source_filename"] for item in response.json["items"]],
            ["lecture-one.txt", "lecture-two.md"],
        )
        self.assertEqual(generate.call_count, 2)

    def test_placeholder_api_key_is_not_configured(self):
        uploaded = self.upload("notes.txt", b"Class notes")
        with patch.dict(
            os.environ,
            {
                "OPENAI_API_KEY": "your_openai_api_key_here",
                "GROQ_API_KEY": "",
            },
        ):
            self.assertFalse(ai_tutor.is_configured())
            response = self.client.post(
                "/study-rescue/api/ai",
                json={
                    "mode": "teach",
                    "file_ids": [uploaded.json["file"]["id"]],
                    "message": "Explain this",
                },
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["provider"], "Local extractive")
        self.assertTrue(any("placeholder" in item for item in response.json["warnings"]))

    def test_prefixed_placeholder_keys_are_not_usable(self):
        with patch.dict(
            os.environ,
            {
                "OPENAI_API_KEY": "sk-your_openai_api_key_here",
                "GROQ_API_KEY": "gsk_your_groq_api_key_here",
            },
        ):
            self.assertFalse(ai_tutor.is_configured())

    def test_openai_failure_falls_back_to_groq_with_details(self):
        uploaded_file = {
            "extension": ".txt",
            "original_filename": "notes.txt",
            "extracted_text": "Routing protocols select paths through a network.",
            "stored_filename": "notes.txt",
            "content_type": "text/plain",
        }
        with patch.dict(
            os.environ,
            {"OPENAI_API_KEY": "test-openai-key", "GROQ_API_KEY": "test-groq-key"},
        ):
            with patch.object(
                ai_tutor, "_call_openai", side_effect=ai_tutor.ProviderFailure("OpenAI timeout")
            ):
                with patch.object(ai_tutor, "_call_groq", return_value="Groq explanation") as groq_call:
                    result = ai_tutor.answer_from_notes(
                        "teach", [uploaded_file], "Explain routing", [], []
                    )

        self.assertEqual(result["provider"], "Groq")
        self.assertEqual(result["answer"], "Groq explanation")
        self.assertIn("OpenAI timeout", result["warnings"][0])
        groq_call.assert_called_once()

    def test_groq_is_used_when_openai_key_is_missing_for_search(self):
        uploaded_file = {
            "extension": ".txt",
            "original_filename": "notes.txt",
            "extracted_text": "Routing protocols select paths through a network.",
            "stored_filename": "notes.txt",
            "content_type": "text/plain",
        }
        with patch.dict(
            os.environ, {"OPENAI_API_KEY": "", "GROQ_API_KEY": "test-groq-key"}
        ):
            with patch.object(ai_tutor, "_call_groq", return_value="Grounded response"):
                result = ai_tutor.answer_from_notes(
                    "search", [uploaded_file], "Explain routing", [], []
                )

        self.assertEqual(result["provider"], "Groq")
        self.assertEqual(result["answer"], "Grounded response")
        self.assertTrue(any("live web search was unavailable" in item for item in result["warnings"]))
        self.assertTrue(any("OpenAI skipped" in item for item in result["warnings"]))

    def test_local_quiz_grading_is_grounded_in_selected_note(self):
        uploaded_file = {
            "extension": ".txt",
            "original_filename": "network-notes.txt",
            "extracted_text": (
                "Transmission Control Protocol provides reliable, ordered delivery "
                "between applications."
            ),
            "stored_filename": "network-notes.txt",
            "content_type": "text/plain",
        }
        with patch.dict(
            os.environ, {"OPENAI_API_KEY": "", "GROQ_API_KEY": ""}
        ):
            quiz = ai_tutor.answer_from_notes(
                "quiz", [uploaded_file], "", [], []
            )
            expected = json.loads(quiz["quiz_context"])["items"][0]["answer"]
            graded = ai_tutor.answer_from_notes(
                "quiz",
                [uploaded_file],
                f"1. {expected}",
                [],
                [],
                quiz_context=quiz["quiz_context"],
            )
            incorrect = ai_tutor.answer_from_notes(
                "quiz",
                [uploaded_file],
                "1. banana",
                [],
                [],
                quiz_context=quiz["quiz_context"],
            )

        self.assertEqual(quiz["provider"], "Local extractive")
        self.assertIn("1.", quiz["answer"])
        self.assertIn("1. RIGHT", graded["answer"])
        self.assertIn("1. WRONG", incorrect["answer"])
        self.assertIn("Transmission Control Protocol", graded["answer"])

    def test_quiz_api_generates_and_grades_answers(self):
        uploaded = self.upload(
            "network-notes.txt",
            b"Transmission Control Protocol provides reliable, ordered delivery between applications.",
        )
        file_id = uploaded.json["file"]["id"]
        with patch.dict(
            os.environ, {"OPENAI_API_KEY": "", "GROQ_API_KEY": ""}
        ):
            quiz = self.client.post(
                "/study-rescue/api/ai",
                json={"mode": "quiz", "file_ids": [file_id], "message": ""},
            )
            self.assertEqual(quiz.status_code, 200)
            answer = json.loads(quiz.json["quiz_context"])["items"][0]["answer"]

            graded = self.client.post(
                "/study-rescue/api/ai",
                json={
                    "mode": "quiz",
                    "file_ids": [file_id],
                    "message": f"1. {answer}",
                    "quiz_context": quiz.json["quiz_context"],
                },
            )
            incorrect = self.client.post(
                "/study-rescue/api/ai",
                json={
                    "mode": "quiz",
                    "file_ids": [file_id],
                    "message": "1. not the answer",
                    "quiz_context": quiz.json["quiz_context"],
                },
            )

        self.assertEqual(graded.status_code, 200)
        self.assertIn("1. RIGHT", graded.json["answer"])
        self.assertIn("Score: 1/1 correct.", graded.json["answer"])
        self.assertIn("1. WRONG", incorrect.json["answer"])

    def test_local_preparation_uses_note_text_and_matching_syllabus_topics(self):
        uploaded_file = {
            "extension": ".txt",
            "original_filename": "networks.txt",
            "extracted_text": "Routing protocols select paths through a network.",
            "stored_filename": "networks.txt",
            "content_type": "text/plain",
        }
        with patch.dict(
            os.environ, {"OPENAI_API_KEY": "", "GROQ_API_KEY": ""}
        ):
            result = ai_tutor.generate_preparation_items(
                uploaded_file,
                [{"name": "Routing protocols"}, {"name": "Photosynthesis"}],
            )

        self.assertEqual(result["provider"], "Local extractive")
        self.assertTrue(result["items"])
        self.assertTrue(
            all("Routing protocols" in item["description"] for item in result["items"])
        )
        self.assertFalse(any("Photosynthesis" in item["title"] for item in result["items"]))

    def test_pdf_note_normalization_repairs_wrapped_words(self):
        normalized = ai_tutor.normalize_note_text(
            "Computer net-\nworks use routers.\n\nRouting forwards packets."
        )
        self.assertEqual(
            normalized,
            "Computer networks use routers.\n\nRouting forwards packets.",
        )

    def test_groq_vision_request_includes_selected_image(self):
        image_bytes = b"study image data"
        image_path = routes.UPLOADS_DIRECTORY / "diagram.webp"
        image_path.parent.mkdir(parents=True, exist_ok=True)
        image_path.write_bytes(image_bytes)
        uploaded_file = {
            "extension": ".webp",
            "original_filename": "diagram.webp",
            "stored_filename": "diagram.webp",
            "content_type": "image/webp",
            "extracted_text": "",
        }
        with patch("groq.Groq") as groq_client:
            groq_client.return_value.chat.completions.create.return_value.choices = [
                type(
                    "Choice",
                    (),
                    {"message": type("Message", (), {"content": "Image analysis"})()},
                )()
            ]
            answer = ai_tutor._call_groq(
                "Analyze the image.", "Describe this diagram.", [uploaded_file], False, False
            )
            request_arguments = (
                groq_client.return_value.chat.completions.create.call_args.kwargs
            )

        self.assertEqual(answer, "Image analysis")
        self.assertIn("qwen", request_arguments["model"].lower())
        self.assertEqual(request_arguments["messages"][1]["content"][1]["type"], "image_url")
        self.assertTrue(
            request_arguments["messages"][1]["content"][1]["image_url"]["url"].startswith(
                "data:image/webp;base64,"
            )
        )


if __name__ == "__main__":
    unittest.main()

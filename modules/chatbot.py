# ============================================================
# chatbot.py  -  MODULE 1: General Chat Assistant
# Sends messages to the Groq API and returns the reply.
# The quiz module also uses ask_groq() to create AI quizzes.
# ============================================================

# os lets us read the API key from the environment (.env file)
import os

# requests lets Python send messages to websites/APIs over the internet
import requests

# The web address of the Groq chat API
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

# The AI model to use (can be changed in .env with GROQ_MODEL=...)
DEFAULT_MODEL = "openai/gpt-oss-120b"

# Instructions that tell the AI how to behave
SYSTEM_PROMPT = "You are SmartBot, a friendly and helpful assistant. Keep answers short and clear. Reply in plain text without Markdown symbols like ** or #."

# Only send the last 10 messages so requests stay small
MAX_HISTORY = 10


def get_reply(history):
    # Start the message list with the system instructions
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    # Add the recent chat messages, one by one
    for message in history[-MAX_HISTORY:]:
        # Only accept messages from "user" or "assistant" with text content
        if message.get("role") in ["user", "assistant"] and isinstance(message.get("content"), str):
            messages.append({"role": message["role"], "content": message["content"]})

    # Send the messages to Groq and return its answer
    return ask_groq(messages, False)


def ask_groq(messages, json_mode):
    # Sends a list of messages to Groq and returns the reply text.
    # Errors are returned as text starting with "Error:".
    # json_mode=True asks Groq to reply in JSON (the quiz module uses this).

    # Read the secret API key from the .env file (never written in the code)
    api_key = os.getenv("GROQ_API_KEY")

    # If there is no key, explain how to add one
    if not api_key:
        return "Error: GROQ_API_KEY is missing. Add it to your .env file."

    # Read the model name, or use the default one
    model = os.getenv("GROQ_MODEL", DEFAULT_MODEL)

    # The data we send to Groq
    payload = {"model": model, "messages": messages}
    if json_mode:
        payload["response_format"] = {"type": "json_object"}

    # The API key goes in the header (this is how Groq knows who we are)
    headers = {"Authorization": "Bearer " + api_key}

    # Try to contact Groq (it may fail if there is no internet)
    try:
        response = requests.post(GROQ_URL, json=payload, headers=headers, timeout=60)
    except requests.RequestException:
        return "Error: Could not connect to Groq. Check your internet connection."

    # Status 401 means the key is wrong
    if response.status_code == 401:
        return "Error: Your Groq API key is not valid. Check your .env file."
    # Status 404 means the model name does not exist anymore
    if response.status_code == 404:
        return "Error: Model '" + model + "' was not found. Change GROQ_MODEL in your .env file."
    # Status 200 means "OK". Anything else is some other error.
    if response.status_code != 200:
        return "Error: Groq returned status " + str(response.status_code) + ". Try again later."

    # Turn the JSON answer into a Python dictionary
    data = response.json()

    # The reply text is inside: choices -> first item -> message -> content
    return data["choices"][0]["message"]["content"]

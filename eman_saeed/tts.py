# Text-to-speech (TTS): turns SmartBot's written answer into a spoken voice (a .wav file).
# It uses pyttsx3, which speaks with the voices already installed on the computer (works offline).
#
# Try it from the SmartBot folder:
#     python -m eman_saeed.tts "Hello! This is SmartBot." hello.wav

import re
import sys

import pyttsx3

# How fast the voice talks (words per minute). 175 sounds natural.
SPEED = 175


def clean_text(text):
    """Remove symbols so the voice does not read them out loud ("**", "#", "_", "=", emojis...)."""
    text = text.replace("_", " ")  # file_name -> file name
    # Keep letters, numbers, spaces and . , ? ! % (the voice just pauses at . , ? !)
    text = re.sub(r"[^\w\s.,?!%]", " ", text)
    # Squeeze many spaces into one
    return re.sub(r"\s+", " ", text).strip()


def text_to_speech(text, output_path):
    """Say the text and save the voice in output_path (a .wav file)."""
    text = clean_text(text)
    if text == "":
        raise ValueError("There is no text to read out.")

    engine = pyttsx3.init()  # start the voice engine
    engine.setProperty("rate", SPEED)
    engine.save_to_file(text, str(output_path))  # speak into a file instead of the speakers
    engine.runAndWait()  # wait until the file is finished
    engine.stop()
    return output_path


# This part runs only when you start this file directly, not when another file imports it.
if __name__ == "__main__":
    if len(sys.argv) < 3:
        print('Usage: python -m eman_saeed.tts "text to say" output.wav')
    else:
        print("Saved:", text_to_speech(sys.argv[1], sys.argv[2]))

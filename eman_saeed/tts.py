# Text-to-speech (TTS): turns SmartBot's written answer into a spoken voice (a .wav file).
# It uses pyttsx3, which speaks with the voices already installed on the computer (works offline).
#
# Try it from the SmartBot folder:
#     python -m eman_saeed.tts "Hello! This is SmartBot." hello.wav

import re  # Regular expressions: patterns to find and replace characters in text.
import sys  # Reads the text and file name typed after the command (used in the test at the bottom).

import pyttsx3  # The text-to-speech library that uses the computer's own voices.

# How fast the voice talks (words per minute). 175 sounds natural.
SPEED = 175


def clean_text(text):
    """Remove symbols so the voice does not read them out loud ("**", "#", "_", "=", emojis...)."""
    text = text.replace("_", " ")  # file_name -> file name
    # Keep letters, numbers, spaces and . , ? ! % (the voice just pauses at . , ? !)
    # [^...] means "any character that is NOT in this list"; each one is replaced by a space.
    text = re.sub(r"[^\w\s.,?!%]", " ", text)
    # Squeeze many spaces into one
    return re.sub(r"\s+", " ", text).strip()


def text_to_speech(text, output_path):
    """Say the text and save the voice in output_path (a .wav file)."""
    text = clean_text(text)  # First remove the symbols.
    if text == "":  # Only symbols were sent: nothing left to say.
        raise ValueError("There is no text to read out.")

    engine = pyttsx3.init()  # start the voice engine
    engine.setProperty("rate", SPEED)  # set the speaking speed
    engine.save_to_file(text, str(output_path))  # speak into a file instead of the speakers
    engine.runAndWait()  # wait until the file is finished
    engine.stop()  # switch the voice engine off again
    return output_path  # tell the caller where the sound file is


# This part runs only when you start this file directly, not when another file imports it.
if __name__ == "__main__":
    if len(sys.argv) < 3:  # The text or the file name is missing.
        print('Usage: python -m eman_saeed.tts "text to say" output.wav')
    else:
        print("Saved:", text_to_speech(sys.argv[1], sys.argv[2]))

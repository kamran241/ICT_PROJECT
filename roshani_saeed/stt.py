# Speech-to-text (STT): turns a voice recording into written text.
# It uses faster-whisper, a free speech recognition model that runs on your own computer.
#
# Try it from the SmartBot folder:
#     python -m roshani_saeed.stt my_recording.wav

import sys  # Reads the file name typed after the command (used in the test at the bottom).

from faster_whisper import WhisperModel  # The speech recognition model (based on OpenAI Whisper).

# Model size: "tiny" is fastest, "base" is a good balance, "small" is more accurate but slower.
MODEL_SIZE = "base"

# The model is big, so we load it only once and keep it here.
model = None


def load_model():
    """Load the speech model the first time, then reuse it."""
    global model  # We want to change the "model" variable outside this function.
    if model is None:  # Not loaded yet: load it now.
        # The first run downloads the model (about 150 MB), later runs are fast.
        # device="cpu" works on every laptop; "int8" makes it smaller and faster.
        model = WhisperModel(MODEL_SIZE, device="cpu", compute_type="int8")
    return model  # Give back the loaded model.


def speech_to_text(audio_path):
    """Read an audio file (wav, mp3, m4a, webm...) and return what was said as text."""
    # vad_filter=True skips the silent parts of the recording.
    # segments = the pieces of text; info = details like the language (we do not use it).
    segments, info = load_model().transcribe(audio_path, vad_filter=True)

    # The model gives the speech in small pieces (segments); join them into one sentence.
    words = []  # The text of every piece goes in this list.
    for segment in segments:  # Go through every piece of speech...
        words.append(segment.text.strip())  # ...and keep its text, without extra spaces.
    text = " ".join(words).strip()  # Join all pieces with spaces into one text.

    # Nothing was heard: tell the caller instead of returning an empty answer.
    if text == "":
        raise ValueError("No speech was found in the recording.")
    return text  # The words that were said, for example "What is BI?".


# This part runs only when you start this file directly, not when another file imports it.
if __name__ == "__main__":
    if len(sys.argv) < 2:  # No file name was given after the command.
        print("Usage: python -m roshani_saeed.stt <audio file>")
    else:
        print(speech_to_text(sys.argv[1]))  # Turn the given file into text and print it.

# Speech-to-text (STT): turns a voice recording into written text.
# It uses faster-whisper, a free speech recognition model that runs on your own computer.
#
# Try it from the SmartBot folder:
#     python -m roshani_saeed.stt my_recording.wav

import sys

from faster_whisper import WhisperModel

# Model size: "tiny" is fastest, "base" is a good balance, "small" is more accurate but slower.
MODEL_SIZE = "base"

# The model is big, so we load it only once and keep it here.
model = None


def load_model():
    """Load the speech model the first time, then reuse it."""
    global model
    if model is None:
        # The first run downloads the model (about 150 MB), later runs are fast.
        # device="cpu" works on every laptop; "int8" makes it smaller and faster.
        model = WhisperModel(MODEL_SIZE, device="cpu", compute_type="int8")
    return model


def speech_to_text(audio_path):
    """Read an audio file (wav, mp3, m4a, webm...) and return what was said as text."""
    # vad_filter=True skips the silent parts of the recording.
    segments, info = load_model().transcribe(audio_path, vad_filter=True)

    # The model gives the speech in small pieces (segments); join them into one sentence.
    words = []
    for segment in segments:
        words.append(segment.text.strip())
    text = " ".join(words).strip()

    # Nothing was heard: tell the caller instead of returning an empty answer.
    if text == "":
        raise ValueError("No speech was found in the recording.")
    return text


# This part runs only when you start this file directly, not when another file imports it.
if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python -m roshani_saeed.stt <audio file>")
    else:
        print(speech_to_text(sys.argv[1]))

# Speech-to-text (STT): asking SmartBot with your voice

**In one sentence:** you click the 🎤 button, say your question, and SmartBot writes what you said into the question box for you.

Written by Roshani Saeed's part of the project: [`roshani_saeed/stt.py`](../roshani_saeed/stt.py).

---

## Think of it like this

Imagine you leave a voice message for a friend who is very good at typing. They listen to the message and type out every word for you. That is speech-to-text:

- **You** = the person speaking into the microphone.
- **The browser** = the phone that records the voice message.
- **Our server** = the post office that delivers it.
- **The Whisper model** = the friend who listens and types.

---

## The journey of your voice, step by step

```
1. You click 🎤            The button turns red: "I am listening"
2. You speak               The browser records your voice
3. You click 🎤 again       Recording stops, the button turns grey
4. Browser → server        The recording is sent to /api/stt/
5. Server → Whisper        Whisper listens and writes down the words
6. Server → browser        The words are sent back
7. Question box            Your words appear in the box. Check them, then press Send
```

The words are **not** sent to the AI automatically. You can fix a misheard word first, then press **Send** yourself.

---

## Words you will see

| Word | What it means |
|---|---|
| **STT** | Speech-to-text: turning spoken words into written words. |
| **Microphone permission** | The browser asks "Can this page use your mic?" the first time. You must click *Allow*. |
| **Recording** | The sound of your voice saved as a small audio file (a `.webm` file). |
| **Server** | Our Python program (`app.py`) that runs on the computer and does the hard work. |
| **Route / API** | An "address" on the server that does one job, like `/api/stt/` = "turn this recording into text". |
| **Whisper** | A free speech recognition model made by OpenAI. We use a fast version called **faster-whisper**. It runs on our own computer, so your voice is not sent to the internet. |
| **Model** | A program that has learned from lots of examples. Whisper learned from thousands of hours of speech. |
| **Function** | A named set of steps, like a recipe. You give it something, it gives you something back. |

---

## Part 1: The button you see (HTML)

File: [`templates/index.html`](../templates/index.html)

```html
<!-- Click to speak your question, click again to stop -->
<button id="mic-button" class="button mic" type="button" title="Speak your question">🎤</button>
```

| Piece | What it means |
|---|---|
| `<!-- ... -->` | A note for people reading the code. The browser ignores it. |
| `<button>` | Puts a clickable button on the page. |
| `id="mic-button"` | The button's name, so our JavaScript can find it later. |
| `class="button mic"` | Its style group: it looks like our other buttons (`button`), plus the mic look (`mic`). |
| `type="button"` | "This is a normal button." Without it, clicking would send the question form by mistake. |
| `title="Speak your question"` | The little hint you see when you hold the mouse over it. |
| `🎤` | What is shown on the button: a microphone emoji. |

The button sits inside the question box, between the text field and **Send**.

---

## Part 2: How the button looks (CSS)

File: [`static/style.css`](../static/style.css)

```css
/* Microphone button: grey normally, red while recording */
.mic {
    background: #64748b;
}
.mic.recording {
    background: #dc2626;
}
```

| Line | What it means |
|---|---|
| `.mic { ... }` | Rules for every element with the class `mic` (our microphone button). |
| `background: #64748b;` | Colour it **grey** when it is waiting. `#64748b` is a colour code. |
| `.mic.recording { ... }` | Rules for when the button **also** has the class `recording`. |
| `background: #dc2626;` | Colour it **red** while it is recording, so you know it is listening. |

**Want a different colour?** Change `#dc2626` to another colour code (for example `#16a34a` for green), save, and refresh the page.

---

## Part 3: The browser code (JavaScript)

File: [`static/app.js`](../static/app.js), the section called *"Speak your question (speech-to-text)"*.

This code runs **inside the browser**. It records your voice and sends it to the server.

### 3a. Getting ready

```js
const micButton = document.getElementById("mic-button");
let recorder = null; // the browser's voice recorder, null when not recording
let pieces = []; // the recorded sound arrives in small pieces
```

| Line | What it does |
|---|---|
| `const micButton = document.getElementById("mic-button");` | Finds the 🎤 button on the page (by its name `mic-button`) and remembers it as `micButton`. |
| `let recorder = null;` | A box for the voice recorder. `null` means "empty": we are **not** recording right now. |
| `let pieces = [];` | An empty list. The recording arrives in small chunks of sound, and we collect them here. |

### 3b. What happens when you click 🎤

```js
micButton.onclick = async () => {
    // Second click: stop recording (the "onstop" code below then runs)
    if (recorder) {
        recorder.stop();
        return;
    }
```

| Line | What it does |
|---|---|
| `micButton.onclick = async () => {` | "When someone clicks the mic button, do the following steps." `async` means some steps may need to wait (for example, for your permission). |
| `if (recorder) {` | Are we already recording? (Is the recorder box not empty?) |
| `recorder.stop();` | Yes: this is the **second** click, so stop recording. |
| `return;` | Stop here. Nothing else to do on this click. |

```js
    // First click: ask to use the microphone and start recording
    const microphone = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    if (!microphone) {
        alert("Please allow the microphone to speak your question.");
        return;
    }
```

| Line | What it does |
|---|---|
| `navigator.mediaDevices.getUserMedia({ audio: true })` | Asks the browser: "May I use the microphone?" The browser shows the *Allow / Block* popup. `audio: true` means sound only, no camera. |
| `await` | Wait until the person answers the popup. |
| `.catch(() => null)` | If they click *Block* (or there is no microphone), give back "nothing" instead of crashing. |
| `if (!microphone) {` | If we did not get a microphone... |
| `alert("Please allow the microphone...");` | ...show a friendly message explaining why it did not work. |
| `return;` | ...and stop. |

```js
    recorder = new MediaRecorder(microphone);
    pieces = [];
    recorder.ondataavailable = (event) => pieces.push(event.data);
```

| Line | What it does |
|---|---|
| `recorder = new MediaRecorder(microphone);` | Creates a voice recorder that listens to the microphone. `MediaRecorder` is built into every modern browser. |
| `pieces = [];` | Empties the list, so an old recording is never mixed in. |
| `recorder.ondataavailable = (event) => pieces.push(event.data);` | "Every time a piece of sound is ready, add it to the `pieces` list." |

```js
    recorder.onstop = () => {
        microphone.getTracks().forEach((track) => track.stop()); // turn the microphone off
        recorder = null;
        micButton.classList.remove("recording");
        sendRecording(new Blob(pieces, { type: "audio/webm" }));
    };
```

These steps run **when the recording stops** (after the second click):

| Line | What it does |
|---|---|
| `recorder.onstop = () => {` | "When the recorder stops, do these steps." |
| `microphone.getTracks().forEach((track) => track.stop());` | Turns the microphone fully off, so the browser's red "recording" dot disappears. |
| `recorder = null;` | Empties the recorder box: we are no longer recording. |
| `micButton.classList.remove("recording");` | Takes away the `recording` style, so the button turns **grey** again. |
| `new Blob(pieces, { type: "audio/webm" })` | Glues all the sound pieces together into **one** audio file (a "Blob") of type `webm`. |
| `sendRecording(...)` | Sends that audio file to the server (explained in 3c). |

```js
    recorder.start();
    micButton.classList.add("recording"); // button turns red
};
```

| Line | What it does |
|---|---|
| `recorder.start();` | Starts recording your voice. |
| `micButton.classList.add("recording");` | Adds the `recording` style, so the button turns **red**. |
| `};` | End of the click steps. |

### 3b-2. Showing that it can hear you

While you speak, a line appears above the question box: five bars that move with your voice, a short message and a timer. The button shows **Stop**.

The function `showVoice(microphone)` in `app.js` does this:

| Step | What it does |
|---|---|
| `createAnalyser()` | Makes a "meter" that can look at the sound from the microphone. |
| `setInterval(..., 100)` | Repeats the steps below 10 times a second. |
| `getByteTimeDomainData(sound)` | Reads the latest bit of sound. Silence gives the number 128; louder sound is further from 128. |
| `loudness` | Turns that into a number from 0 (silent) to 1 (very loud). |
| `setProperty("--level", ...)` | Gives the number to the CSS, which makes the bars taller. |
| `quiet` | Counts how long there has been no voice, to choose the message. |

| Message | When |
|---|---|
| "I can hear you... click Stop when you finish" | A voice was heard in the last 1.5 seconds |
| "Listening... please speak" | It is quiet |
| "I cannot hear you. Speak louder or check your microphone" | It has been quiet for 5 seconds |
| "Turning your voice into text..." | You clicked Stop, and the server is working |

This only measures the **loudness**. The words are still found later by `stt.py` on the server.

### 3c. Sending the recording and showing the words

```js
// Send the recording to the server and put the words in the question box
async function sendRecording(recording) {
    questionBox.value = "";
    micText.textContent = "Turning your voice into text...";
```

| Line | What it does |
|---|---|
| `async function sendRecording(recording) {` | A function (a recipe) called `sendRecording`. It receives the audio file as `recording`. |
| `questionBox.value = "";` | Clears the question box. |
| `micText.textContent = "Turning your voice into text...";` | Shows a message above the box so you know something is happening. |

```js
    const form = new FormData();
    form.append("audio", recording);
    const response = await fetch("/api/stt/", { method: "POST", body: form });
    const data = await response.json().catch(() => ({ error: "Something went wrong." }));
```

| Line | What it does |
|---|---|
| `const form = new FormData();` | Makes an empty "envelope" to send a file in. |
| `form.append("audio", recording);` | Puts the recording in the envelope and labels it `audio` (the server looks for this label). |
| `fetch("/api/stt/", { method: "POST", body: form })` | Sends the envelope to the server address `/api/stt/`. `POST` means "I am sending you something". |
| `await` | Wait for the server's reply. |
| `response.json()` | Reads the reply, which looks like `{"text": "What is business intelligence?"}`. |
| `.catch(() => ({ error: "Something went wrong." }))` | If the reply cannot be read, use a simple error message instead of crashing. |

```js
    micStatus.hidden = true;
    if (response.ok) {
        questionBox.value = data.text; // check the text, then press Send
        questionBox.focus();
    } else {
        alert(data.error);
    }
}
```

| Line | What it does |
|---|---|
| `micStatus.hidden = true;` | Hides the line above the box again. |
| `if (response.ok) {` | Did the server say "all good"? |
| `questionBox.value = data.text;` | Yes: put your spoken words into the question box. |
| `questionBox.focus();` | Puts the typing cursor in the box, so you can fix a word right away. |
| `} else {` | If something went wrong... |
| `alert(data.error);` | ...show the server's message, for example *"No speech was found in the recording."* |

---

## Part 4: The server door (Python, app.py)

File: [`app.py`](../app.py)

The browser sends the recording here. This code receives it and hands it to Roshani's function.

```python
from roshani_saeed.stt import speech_to_text
```

At the top of the file: "Borrow the `speech_to_text` function from Roshani's file, so we can use it here."

```python
# Speech-to-text: the browser sends a voice recording, we send back the words as text.
@app.route("/api/stt/", methods=["POST"])
def stt():
    audio = request.files.get("audio")
    if audio is None:
        return jsonify(error="No recording was sent."), 400
```

| Line | What it does |
|---|---|
| `@app.route("/api/stt/", methods=["POST"])` | Opens the server address `/api/stt/`. It accepts things being **sent** to it (`POST`). |
| `def stt():` | The function that runs every time a recording arrives. |
| `audio = request.files.get("audio")` | Opens the envelope and takes out the file labelled `audio`. |
| `if audio is None:` | Was there no recording in the envelope? |
| `return jsonify(error="No recording was sent."), 400` | Then reply with an error. `400` means "you sent something wrong". |

```python
    with TemporaryDirectory() as temp_dir:  # The recording is deleted after we read it.
        audio_path = Path(temp_dir) / "recording.webm"
        audio.save(audio_path)
```

| Line | What it does |
|---|---|
| `with TemporaryDirectory() as temp_dir:` | Makes a temporary folder. When this block ends, the folder **and the recording inside it are deleted** automatically. Your voice is not kept. |
| `audio_path = Path(temp_dir) / "recording.webm"` | Decides the file's place: `temporary folder / recording.webm`. |
| `audio.save(audio_path)` | Saves the recording there, so Whisper can read it. |

```python
        try:
            text = speech_to_text(str(audio_path))
        except ValueError as error:  # Nothing was said in the recording.
            return jsonify(error=str(error)), 400
    return jsonify(text=text), 200
```

| Line | What it does |
|---|---|
| `try:` | "Try these steps, and be ready if something goes wrong." |
| `text = speech_to_text(str(audio_path))` | Calls **Roshani's function**: give it the recording, get back the words. |
| `except ValueError as error:` | If the function says "I heard nothing"... |
| `return jsonify(error=str(error)), 400` | ...send that message back to the browser. |
| `return jsonify(text=text), 200` | Everything worked: send back the words, like `{"text": "What is BI?"}`. `200` means "OK". |

---

## Part 5: Roshani's speech-to-text file (Python)

File: [`roshani_saeed/stt.py`](../roshani_saeed/stt.py)

This is the part that actually **listens and writes down the words**.

### 5a. The top of the file

```python
import sys

from faster_whisper import WhisperModel
```

| Line | What it does |
|---|---|
| `import sys` | Borrows Python's `sys` tool, used at the bottom to read what you type in the terminal. |
| `from faster_whisper import WhisperModel` | Borrows the Whisper speech model from the `faster-whisper` library (installed with `requirements.txt`). |

```python
# Model size: "tiny" is fastest, "base" is a good balance, "small" is more accurate but slower.
MODEL_SIZE = "base"

# The model is big, so we load it only once and keep it here.
model = None
```

| Line | What it does |
|---|---|
| `MODEL_SIZE = "base"` | Chooses which size of Whisper to use. Bigger = more accurate but slower. `base` is a good middle. |
| `model = None` | An empty box where the model will be kept once it is loaded. |

### 5b. `load_model()`: get the model ready

```python
def load_model():
    """Load the speech model the first time, then reuse it."""
    global model
    if model is None:
        model = WhisperModel(MODEL_SIZE, device="cpu", compute_type="int8")
    return model
```

| Line | What it does |
|---|---|
| `def load_model():` | A function called `load_model`. |
| `"""Load the speech model..."""` | A short description of the function, for people reading the code. |
| `global model` | "Use the `model` box from the top of the file, not a new one." |
| `if model is None:` | Is the box still empty (this is the first time)? |
| `model = WhisperModel(MODEL_SIZE, device="cpu", compute_type="int8")` | Load Whisper. `device="cpu"` works on any laptop (no graphics card needed). `int8` makes it smaller and faster. The **very first time**, it downloads the model (about 150 MB). |
| `return model` | Give back the loaded model. The next time, it is already in the box, so it is instant. |

**Why load only once?** Loading Whisper takes a few seconds. Doing it once and keeping it means only the first voice question is slow; the rest are quick.

### 5c. `speech_to_text()`: listen and write

```python
def speech_to_text(audio_path):
    """Read an audio file (wav, mp3, m4a, webm...) and return what was said as text."""
    # vad_filter=True skips the silent parts of the recording.
    segments, info = load_model().transcribe(audio_path, vad_filter=True)
```

| Line | What it does |
|---|---|
| `def speech_to_text(audio_path):` | The main function. You give it the place of an audio file (`audio_path`). |
| `load_model()` | Gets the Whisper model (loads it the first time). |
| `.transcribe(audio_path, vad_filter=True)` | **Whisper listens to the file.** `vad_filter=True` ("voice activity detection") skips the silent parts, so pauses are not turned into strange words. |
| `segments, info = ...` | Whisper gives back the speech in parts (`segments`), plus some extra details (`info`, such as the language) that we do not need. |

```python
    # The model gives the speech in small pieces (segments); join them into one sentence.
    words = []
    for segment in segments:
        words.append(segment.text.strip())
    text = " ".join(words).strip()
```

| Line | What it does |
|---|---|
| `words = []` | An empty list to collect the pieces of text. |
| `for segment in segments:` | Go through each piece of speech, one by one. |
| `words.append(segment.text.strip())` | Take that piece's text, remove extra spaces at the ends (`strip`), and add it to the list. |
| `text = " ".join(words).strip()` | Glue all pieces into one sentence with a space between them. |

```python
    # Nothing was heard: tell the caller instead of returning an empty answer.
    if text == "":
        raise ValueError("No speech was found in the recording.")
    return text
```

| Line | What it does |
|---|---|
| `if text == "":` | Is the sentence empty (nobody spoke, or it was only noise)? |
| `raise ValueError("No speech was found in the recording.")` | Then report a clear problem. `app.py` catches this and shows the message in the browser. |
| `return text` | Otherwise give back the words, for example `"What is business intelligence?"`. |

### 5d. Testing it on its own

```python
if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python -m roshani_saeed.stt <audio file>")
    else:
        print(speech_to_text(sys.argv[1]))
```

| Line | What it does |
|---|---|
| `if __name__ == "__main__":` | "Only do this when someone runs **this file directly**", not when `app.py` borrows the function. |
| `if len(sys.argv) < 2:` | Did the person forget to give an audio file name? |
| `print("Usage: ...")` | Then show how to use it. |
| `print(speech_to_text(sys.argv[1]))` | Otherwise turn the given file into text and print it. |

---

## Try it yourself

**In the app:** start SmartBot (`bash run.sh`), open <http://localhost:5000>, click 🎤, say *"What is business intelligence?"*, click 🎤 again, and watch the words appear.

**Without the app** (from the `SmartBot` folder):

```powershell
venv\Scripts\python.exe -m roshani_saeed.stt my_recording.wav
```

---

## When something goes wrong

| What you see | Why | What to do |
|---|---|---|
| *"Please allow the microphone..."* | You clicked *Block*, or there is no microphone. | Click the 🔒 lock icon next to the web address and allow the microphone. |
| *"No speech was found in the recording."* | The recording was silent or too quiet. | Speak closer to the microphone and a bit louder. |
| The first question takes a few seconds | Whisper is loading (and downloading the very first time). | Wait once; later questions are fast. Try one before your demo. |
| A word is wrong | Speech recognition is not perfect, especially with names. | Fix the word in the box before pressing Send. |

---

## Quick summary

- **HTML** puts the 🎤 button on the page.
- **CSS** makes it grey, or red while recording.
- **JavaScript** records your voice in the browser and sends it to `/api/stt/`.
- **`app.py`** receives the recording, saves it for a moment, and calls Roshani's function.
- **`roshani_saeed/stt.py`** uses Whisper to turn the voice into text.
- The text comes back and appears in the question box. The recording is deleted.

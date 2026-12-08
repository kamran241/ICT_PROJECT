# Text-to-speech (TTS): SmartBot reads its answer out loud

**In one sentence:** under every answer there is a **🔊 Listen** button; click it and SmartBot reads the answer to you in a spoken voice.

Written by Eman Saeed's part of the project: [`eman_saeed/tts.py`](../eman_saeed/tts.py).

---

## Think of it like this

Imagine you hand a written note to a newsreader. Before reading it on air, they cross out the symbols nobody says out loud (stars, hashtags, arrows), then they read the words clearly into a microphone, and the recording is played to you. That is text-to-speech:

- **The answer text** = the written note.
- **`clean_text()`** = crossing out the symbols.
- **pyttsx3** = the newsreader's voice.
- **The `.wav` file** = the recording.
- **Your browser** = the speaker that plays it.

---

## The journey of an answer, step by step

```
1. You click 🔊 Listen        The button says "⏳ Loading..."
2. Browser → server           The answer text is sent to /api/tts/
3. Server cleans the text     Symbols like ** # _ = -> and emojis are removed
4. pyttsx3 speaks the text    The voice is saved as a sound file (answer.wav)
5. Server → browser           The sound file is sent back, then deleted
6. Browser plays it           The button says "⏹ Stop" while it talks
7. Finished (or Stop clicked) The button says "🔊 Listen" again
```

Only one answer talks at a time: clicking **Listen** on another answer stops the first one.

---

## Words you will see

| Word | What it means |
|---|---|
| **TTS** | Text-to-speech: turning written words into a spoken voice. |
| **pyttsx3** | A free Python library that speaks text using the voices already installed on the computer (on Windows, the same voices Windows uses). It works **offline**: no internet needed. |
| **`.wav` file** | A common sound file format, like an mp3. |
| **Server** | Our Python program (`app.py`) that runs on the computer and does the hard work. |
| **Route / API** | An "address" on the server that does one job, like `/api/tts/` = "turn this text into speech". |
| **Function** | A named set of steps, like a recipe. You give it something, it gives you something back. |
| **Regular expression (regex)** | A short pattern that finds certain characters in text, like "every symbol that is not a letter or a number". |

---

## Part 1: Where the Listen button comes from (JavaScript)

There is no Listen button written in the HTML file. Instead, the browser code **adds one to every answer** when the answer appears.

File: [`static/app.js`](../static/app.js), inside the `addMessage` function:

```js
    // Every answer gets a "Listen" button that reads it out loud
    if (type === "bot") {
        bubble.append(listenButton(text));
    }
```

| Line | What it does |
|---|---|
| `if (type === "bot") {` | Is this message an answer from SmartBot? (Your own questions do not get a Listen button, and neither do "Thinking..." or error messages.) |
| `listenButton(text)` | Makes a new Listen button for **this** answer's text (explained in Part 3). |
| `bubble.append(...)` | Puts the button at the bottom of the answer bubble. |

---

## Part 2: How the button looks (CSS)

File: [`static/style.css`](../static/style.css)

```css
/* "Listen" button under each answer */
.listen {
    margin-top: 8px;
    padding: 4px 10px;
    border: 1px solid #ddd;
    border-radius: var(--corner);
    background: white;
    color: var(--main-color);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
}
.listen:hover {
    background: var(--page-color);
}
```

| Line | What it means |
|---|---|
| `.listen { ... }` | Rules for every element with the class `listen` (our Listen buttons). |
| `margin-top: 8px;` | A little space above the button, so it does not touch the answer text. |
| `padding: 4px 10px;` | Space inside the button: 4 pixels top and bottom, 10 left and right. |
| `border: 1px solid #ddd;` | A thin light-grey outline. |
| `border-radius: var(--corner);` | Round corners, using the same roundness as the rest of the app (set at the top of `style.css`). |
| `background: white;` | White inside. |
| `color: var(--main-color);` | The text uses the app's main colour (blue by default). |
| `font: inherit;` | Use the same font as the rest of the page. |
| `font-size: 13px;` | Slightly smaller text than the answer. |
| `cursor: pointer;` | Show the "hand" cursor when hovering, so it feels clickable. |
| `.listen:hover { background: var(--page-color); }` | When the mouse is over it, the background turns light grey. |

**Want a different look?** Change `--main-color` at the top of `style.css`, and the Listen text colour changes with the rest of the app.

---

## Part 3: The browser code (JavaScript)

File: [`static/app.js`](../static/app.js), the section called *"Listen to an answer (text-to-speech, eman_saeed/tts.py)"*.

### 3a. Remembering what is playing

```js
let nowPlaying = null; // the answer being read out right now: { audio, button }
```

| Line | What it does |
|---|---|
| `let nowPlaying = null;` | A box that remembers **which answer is talking right now** (its sound and its button). `null` means "nothing is playing". |

### 3b. `stopPlaying()`: the stop function

```js
// Stop the answer that is being read out (if any)
function stopPlaying() {
    if (nowPlaying) {
        nowPlaying.audio.pause();
        nowPlaying.button.textContent = "🔊 Listen";
        nowPlaying = null;
    }
}
```

| Line | What it does |
|---|---|
| `function stopPlaying() {` | A function called `stopPlaying`. |
| `if (nowPlaying) {` | Is an answer talking right now? |
| `nowPlaying.audio.pause();` | Then stop the sound. |
| `nowPlaying.button.textContent = "🔊 Listen";` | Change that button's label back to **🔊 Listen**. |
| `nowPlaying = null;` | Empty the box: nothing is playing any more. |

### 3c. `listenButton()`: making a Listen button

```js
// A "Listen" button: asks the server to turn the answer into speech, then plays it
function listenButton(text) {
    const button = document.createElement("button");
    button.className = "listen";
    button.textContent = "🔊 Listen";
```

| Line | What it does |
|---|---|
| `function listenButton(text) {` | A function that makes a button for one answer. `text` is that answer's words. |
| `document.createElement("button")` | Creates a new, empty button. |
| `button.className = "listen";` | Gives it the `listen` style from Part 2. |
| `button.textContent = "🔊 Listen";` | Writes **🔊 Listen** on it. |

### 3d. What happens when you click it

```js
    button.onclick = async () => {
        const wasPlayingThis = nowPlaying && nowPlaying.button === button;
        stopPlaying(); // only one answer talks at a time
        if (wasPlayingThis) return; // this click meant "stop"
```

| Line | What it does |
|---|---|
| `button.onclick = async () => {` | "When this button is clicked, do these steps." `async` means some steps wait (for the server). |
| `const wasPlayingThis = nowPlaying && nowPlaying.button === button;` | Check: is **this** answer the one talking right now? |
| `stopPlaying();` | Stop whatever is talking, so two answers never talk at once. |
| `if (wasPlayingThis) return;` | If this answer was the one talking, the click meant **Stop**, so we are done. |

```js
        button.textContent = "⏳ Loading...";
        const response = await fetch("/api/tts/", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: text }),
        });
```

| Line | What it does |
|---|---|
| `button.textContent = "⏳ Loading...";` | Shows **⏳ Loading...** while the server makes the voice. |
| `fetch("/api/tts/", { ... })` | Sends a message to the server address `/api/tts/`. |
| `method: "POST",` | "I am sending you something." |
| `headers: { "Content-Type": "application/json" },` | Tells the server the message is written in JSON (a simple text format). |
| `body: JSON.stringify({ text: text }),` | The message itself: `{"text": "the answer..."}`. |
| `await` | Wait for the server's reply. |

```js
        if (!response.ok) {
            button.textContent = "🔊 Listen";
            alert("Sorry, the answer could not be read out.");
            return;
        }
```

| Line | What it does |
|---|---|
| `if (!response.ok) {` | Did the server say something went wrong? |
| `button.textContent = "🔊 Listen";` | Put the normal label back. |
| `alert("Sorry, the answer could not be read out.");` | Show a friendly message. |
| `return;` | Stop here. |

```js
        // The server sends back a .wav file: play it
        const audio = new Audio(URL.createObjectURL(await response.blob()));
        audio.onended = stopPlaying; // finished talking: show "Listen" again
        nowPlaying = { audio: audio, button: button };
        button.textContent = "⏹ Stop";
        audio.play();
    };
    return button;
}
```

| Line | What it does |
|---|---|
| `await response.blob()` | Takes the sound file out of the server's reply. |
| `URL.createObjectURL(...)` | Gives that sound file a temporary web address inside the browser, so it can be played. |
| `new Audio(...)` | Creates a sound player with that file loaded. |
| `audio.onended = stopPlaying;` | "When the sound finishes by itself, run `stopPlaying`", which puts **🔊 Listen** back. |
| `nowPlaying = { audio: audio, button: button };` | Remember that this answer is now the one talking. |
| `button.textContent = "⏹ Stop";` | Change the label to **⏹ Stop**. |
| `audio.play();` | Play the voice through the speakers. |
| `return button;` | Give the finished button back to `addMessage`, which puts it under the answer. |

---

## Part 4: The server door (Python, app.py)

File: [`app.py`](../app.py)

The browser sends the answer text here. This code hands it to Eman's function and sends back the sound.

```python
from eman_saeed.tts import text_to_speech
```

At the top of the file: "Borrow the `text_to_speech` function from Eman's file, so we can use it here."

```python
# Text-to-speech: the browser sends an answer, we send back a spoken version (.wav).
@app.route("/api/tts/", methods=["POST"])
def tts():
    payload = request.get_json(silent=True) or {}
    text = payload.get("text")
    if not isinstance(text, str) or not text.strip():
        return jsonify(error="No text was sent."), 400
```

| Line | What it does |
|---|---|
| `@app.route("/api/tts/", methods=["POST"])` | Opens the server address `/api/tts/`. It accepts things being **sent** to it (`POST`). |
| `def tts():` | The function that runs every time the browser asks for speech. |
| `payload = request.get_json(silent=True) or {}` | Reads the JSON message `{"text": "..."}`. If it cannot be read, use an empty message `{}` instead of crashing. |
| `text = payload.get("text")` | Takes out the answer text. |
| `if not isinstance(text, str) or not text.strip():` | Is the text missing, not text at all, or only spaces? |
| `return jsonify(error="No text was sent."), 400` | Then reply with an error. `400` means "you sent something wrong". |

```python
    with TemporaryDirectory() as temp_dir:  # The sound file is deleted after we send it.
        audio_path = Path(temp_dir) / "answer.wav"
        try:
            text_to_speech(text, audio_path)
        except ValueError as error:  # Only symbols, nothing to say.
            return jsonify(error=str(error)), 400
        sound = audio_path.read_bytes()
    return app.response_class(sound, mimetype="audio/wav")
```

| Line | What it does |
|---|---|
| `with TemporaryDirectory() as temp_dir:` | Makes a temporary folder. When this block ends, the folder and the sound file inside it are **deleted** automatically. |
| `audio_path = Path(temp_dir) / "answer.wav"` | Decides where the sound file goes: `temporary folder / answer.wav`. |
| `try:` | "Try these steps, and be ready if something goes wrong." |
| `text_to_speech(text, audio_path)` | Calls **Eman's function**: speak the text and save it as `answer.wav`. |
| `except ValueError as error:` | If the text was only symbols (nothing to say)... |
| `return jsonify(error=str(error)), 400` | ...send that message back to the browser. |
| `sound = audio_path.read_bytes()` | Reads the finished sound file into memory, **before** the folder is deleted. |
| `return app.response_class(sound, mimetype="audio/wav")` | Sends the sound back to the browser and labels it as a `.wav` sound. |

---

## Part 5: Eman's text-to-speech file (Python)

File: [`eman_saeed/tts.py`](../eman_saeed/tts.py)

This is the part that **cleans the text and creates the voice**.

### 5a. The top of the file

```python
import re
import sys

import pyttsx3

# How fast the voice talks (words per minute). 175 sounds natural.
SPEED = 175
```

| Line | What it does |
|---|---|
| `import re` | Borrows Python's `re` tool, which finds patterns in text (used to remove symbols). |
| `import sys` | Borrows Python's `sys` tool, used at the bottom to read what you type in the terminal. |
| `import pyttsx3` | Borrows the pyttsx3 voice library (installed with `requirements.txt`). |
| `SPEED = 175` | How fast the voice talks, in words per minute. Lower = slower, higher = faster. |

**Want a slower voice for your presentation?** Change `175` to `150`.

### 5b. `clean_text()`: remove the symbols

The AI's answers contain marks like `**bold**`, `### headings`, `file_name.pdf` and emojis. A voice would say these out loud ("star star", "underscore"...), so we remove them first.

```python
def clean_text(text):
    """Remove symbols so the voice does not read them out loud ("**", "#", "_", "=", emojis...)."""
    text = text.replace("_", " ")  # file_name -> file name
    # Keep letters, numbers, spaces and . , ? ! % (the voice just pauses at . , ? !)
    text = re.sub(r"[^\w\s.,?!%]", " ", text)
    # Squeeze many spaces into one
    return re.sub(r"\s+", " ", text).strip()
```

| Line | What it does |
|---|---|
| `def clean_text(text):` | A function called `clean_text`. You give it text, it gives back cleaner text. |
| `text = text.replace("_", " ")` | Changes every underscore into a space: `file_name` becomes `file name`. |
| `re.sub(r"[^\w\s.,?!%]", " ", text)` | Finds every character that is **not** a letter, number, space, `.` `,` `?` `!` or `%`, and replaces it with a space. So `**`, `#`, `=`, `->`, brackets and emojis all disappear. |
| `re.sub(r"\s+", " ", text)` | Many spaces in a row become one space. |
| `.strip()` | Removes spaces at the very start and end. |
| `return ...` | Gives back the clean text. |

**Why keep `. , ? !`?** The voice does **not** say "full stop" or "comma"; it just takes a short pause there, which makes it sound natural. And `%` is kept so "20%" is read as "twenty percent".

**Example:**

| Before | After |
|---|---|
| `Hello! 👋 **BI** = data -> insights; see page_1, file_name.pdf.` | `Hello! BI data insights see page 1, file name.pdf.` |

### 5c. `text_to_speech()`: create the voice

```python
def text_to_speech(text, output_path):
    """Say the text and save the voice in output_path (a .wav file)."""
    text = clean_text(text)
    if text == "":
        raise ValueError("There is no text to read out.")
```

| Line | What it does |
|---|---|
| `def text_to_speech(text, output_path):` | The main function. You give it the text and where to save the sound file (`output_path`). |
| `text = clean_text(text)` | First remove the symbols (5b). |
| `if text == "":` | Is nothing left (the text was only symbols)? |
| `raise ValueError("There is no text to read out.")` | Then report a clear problem. `app.py` catches it and tells the browser. |

```python
    engine = pyttsx3.init()  # start the voice engine
    engine.setProperty("rate", SPEED)
    engine.save_to_file(text, str(output_path))  # speak into a file instead of the speakers
    engine.runAndWait()  # wait until the file is finished
    engine.stop()
    return output_path
```

| Line | What it does |
|---|---|
| `engine = pyttsx3.init()` | Starts the voice engine (it uses the computer's built-in voice). |
| `engine.setProperty("rate", SPEED)` | Sets the talking speed to 175 words per minute. |
| `engine.save_to_file(text, str(output_path))` | "Read this text, but record it into a **file** instead of playing it through the speakers." It is recorded on the server, then played in your browser. |
| `engine.runAndWait()` | Actually does the work and waits until the file is completely finished. |
| `engine.stop()` | Turns the voice engine off again, ready for the next answer. |
| `return output_path` | Gives back the place of the finished sound file. |

### 5d. Testing it on its own

```python
if __name__ == "__main__":
    if len(sys.argv) < 3:
        print('Usage: python -m eman_saeed.tts "text to say" output.wav')
    else:
        print("Saved:", text_to_speech(sys.argv[1], sys.argv[2]))
```

| Line | What it does |
|---|---|
| `if __name__ == "__main__":` | "Only do this when someone runs **this file directly**", not when `app.py` borrows the function. |
| `if len(sys.argv) < 3:` | Did the person forget the text or the file name? |
| `print('Usage: ...')` | Then show how to use it. |
| `print("Saved:", text_to_speech(sys.argv[1], sys.argv[2]))` | Otherwise speak the given text, save it to the given file, and print where it was saved. |

---

## Try it yourself

**In the app:** start SmartBot (`bash run.sh`), open <http://localhost:5000>, ask a question, then click **🔊 Listen** under the answer.

**Without the app** (from the `SmartBot` folder):

```powershell
venv\Scripts\python.exe -m eman_saeed.tts "Hello! This is SmartBot." hello.wav
```

Then open `hello.wav` to hear it.

---

## When something goes wrong

| What you see or hear | Why | What to do |
|---|---|---|
| *"Sorry, the answer could not be read out."* | The server could not make the sound (for example, the answer was only symbols). | Try another answer. Check the terminal where SmartBot runs for the error. |
| **⏳ Loading...** for a few seconds | Long answers take a moment to turn into speech. | Wait; it plays as soon as it is ready. |
| No sound at all | The computer's volume is muted, or the wrong speaker is selected. | Check the volume and the sound output device. |
| The voice is too fast | `SPEED` is 175 words per minute. | Lower `SPEED` in `eman_saeed/tts.py`, save, and restart SmartBot. |
| It does not work on Mac/Linux | pyttsx3 uses the computer's own voices; Windows has them built in. | On Linux, install `espeak`. On Mac it uses the built-in voices. |

---

## Quick summary

- **JavaScript** adds a **🔊 Listen** button to every SmartBot answer.
- **CSS** gives it a small white button look.
- Clicking it sends the answer text to `/api/tts/` and shows **⏳ Loading...**.
- **`app.py`** receives the text and calls Eman's function.
- **`eman_saeed/tts.py`** removes the symbols, and pyttsx3 speaks the text into a `.wav` file.
- The sound comes back to the browser and plays, with **⏹ Stop** to stop it. The sound file on the server is deleted.

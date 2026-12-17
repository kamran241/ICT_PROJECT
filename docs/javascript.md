# JavaScript (`static/app.js`): how the page talks to the server

**In one sentence:** JavaScript is the messenger between the web page and our Python server. When you click something, it sends your request to Flask, waits for the reply, and shows the reply on the page without reloading it.

File: [`static/app.js`](../static/app.js). Every line in that file also has a comment, so you can open it and read the comments out loud.

The code below is shortened to the important lines; `...` means some lines were left out. The full code is in the file.

---

## Think of it like this

The web page is made of three files:

| File | Its job | Think of it as |
|---|---|---|
| `templates/index.html` | What is on the page: buttons, question box, chat area | The skeleton |
| `static/style.css` | How it looks: colours, sizes | The clothes |
| `static/app.js` | What happens when you click | The messenger |

The real work (RAG, speech-to-text, text-to-speech) happens in **Python** on the server. JavaScript only **carries messages** back and forth and **updates the page**.

---

## The whole file in one picture

```
You do something          JavaScript sends it to       Flask (app.py) does         JavaScript shows
on the page               this address                 the work in Python          the reply
─────────────────────────────────────────────────────────────────────────────────────────────────
Type a question + Send →  /api/chat/              →    find pieces + AI answer  →  new chat bubble
Choose a PDF           →  /api/pdf/               →    cut + save in ChromaDB   →  "notes.pdf is ready!"
Click the mic twice    →  /api/stt/               →    faster-whisper           →  words in the box
Click Listen           →  /api/tts/               →    pyttsx3 makes a .wav     →  the answer is played
Open the page          →  /api/chats/             →    read saved chats         →  list on the left
```

**Say this:** "Every part of app.js follows the same pattern: the user clicks, JavaScript sends a request to Flask, Flask answers, and JavaScript puts the answer on the page."

---

## Words you will see

| Word | What it means |
|---|---|
| **`const` / `let`** | Make a named box to keep a value in. `const` never changes, `let` can change. |
| **`function`** | A named set of steps, like a recipe. |
| **`document.getElementById("...")`** | Find a part of the HTML page by its `id` name. |
| **`fetch(...)`** | Send a request to the server and get the reply. This is the "messenger". |
| **`async` / `await`** | `await` means "wait here until the server answers". A function that waits must be marked `async`. |
| **JSON** | A simple text format for sending data, like `{"question": "What is BI?"}`. |
| **`onclick` / `onsubmit` / `onchange`** | "When this button is clicked / this form is sent / this file is chosen, run this code." |
| **`createElement` / `append`** | Make a new piece of the page (like a chat bubble) and put it on the screen. |

---

## Part 1: Find the parts of the page

```js
const messages = document.getElementById("messages");
const chatList = document.getElementById("chat-list");
const chatTitle = document.getElementById("chat-title");
const questionBox = document.getElementById("question");

let chatId = null; // null = new chat, not saved yet
```

- Each line finds one part of `index.html` by its `id` and gives it a short name.
- `chatId` remembers which chat is open. `null` means "a new chat that is not saved yet".

**Say this:** "First the code finds the parts of the page it needs: the chat area, the chat list, the title and the question box. `chatId` remembers which conversation we are in."

---

## Part 2: Show a message bubble (`addMessage`)

```js
function addMessage(type, text, sources = []) {
    const bubble = document.createElement("div");
    bubble.className = "message " + type;
    ...
    messages.append(bubble);
    messages.scrollTop = messages.scrollHeight;
    return bubble;
}
```

- Makes a new box (`div`) and styles it as a **user** bubble or a **bot** bubble.
- For answers, each line becomes a paragraph and `**word**` becomes **bold**.
- If the answer came from PDF pages, it adds "From: notes.pdf page 3".
- Every answer gets a **Listen** button.
- At the end it scrolls down, so the newest message is visible.

**Say this:** "`addMessage` draws one chat bubble. We use it for the question, the answer, the 'Thinking...' message and errors. Under each answer it shows the PDF page it came from and a Listen button."

---

## The helper: `post()` (used by Parts 3, 4 and 5)

```js
async function post(url, body) {
    const isFile = body instanceof FormData;
    const response = await fetch(url, {
        method: "POST",
        headers: isFile ? {} : { "Content-Type": "application/json" },
        body: isFile ? body : JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({ error: "Something went wrong." }));
    return { ok: response.ok, data: data };
}
```

- This is the one place where the page **sends data to Flask and reads the reply**.
- `body` is either a file (`FormData`, for the PDF and the voice recording) or normal data (sent as JSON, for a question).
- `fetch(...)` sends it, and `await` waits for the answer.
- If the reply is broken (for example the server crashed), it uses the message "Something went wrong."
- It gives back `ok` (did it work?) and `data` (the server's reply).

**Say this:** "Asking a question, uploading a PDF and the mic all send data to Flask the same way, so that code is written once, in a small function called `post`. It sends the data with `fetch`, waits for the reply, and tells us whether it worked."

---

## Part 3: Ask a question (the most important part)

```js
document.getElementById("chat-form").onsubmit = async (event) => {
    event.preventDefault();
    const question = questionBox.value.trim();
    if (!question) return;

    addMessage("user", question);
    const waiting = addMessage("bot waiting", "Thinking...");

    const { ok, data } = await post("/api/chat/", { question: question, chat_id: chatId });
    waiting.remove();

    addMessage("bot", data.answer, data.sources);
    ...
};
```

Step by step:
1. `onsubmit`: this runs when you press **Send** or Enter.
2. `preventDefault()`: stops the page from reloading.
3. It reads your question. If it is empty, it stops.
4. It shows your question and a "Thinking..." bubble.
5. **`post("/api/chat/", ...)`**: sends the question to Flask as JSON and waits for the answer. On the server, this runs RAG: find the PDF pieces, then the AI writes the answer.
6. It removes "Thinking..." and shows the answer with its pages.
7. If this was a new chat, it remembers the `chat_id` the server gave it.

**Say this:** "When you press Send, JavaScript shows your question, then sends it to Flask at `/api/chat/` with our `post` helper. Flask runs RAG and sends back the answer and the pages. JavaScript removes 'Thinking...' and shows the answer."

---

## Part 4: Upload a PDF

```js
pdfFile.onchange = async () => {
    const form = new FormData();
    form.append("file", pdfFile.files[0]);
    uploadStatus.textContent = "Reading the PDF...";

    const { ok, data } = await post("/api/pdf/", form);
    uploadStatus.textContent = ok ? `${data.filename} is ready!` : data.error;
};
```

- `onchange`: runs when you choose a file.
- `FormData`: the way to send a **file** to the server (JSON is only for text).
- `post` sends the PDF to `/api/pdf/`. Flask cuts it into pieces and saves them in ChromaDB.
- Then it shows "notes.pdf is ready!", or the error message.

**Say this:** "When you choose a PDF, JavaScript packs the file into a FormData and sends it to `/api/pdf/`. Flask reads it, cuts it into pieces and saves them. Then the page says the PDF is ready."

---

## Part 5: The mic button (speech-to-text)

```js
micButton.onclick = async () => {
    if (recorder) { recorder.stop(); return; }   // second click: stop

    const microphone = await navigator.mediaDevices.getUserMedia({ audio: true })...;
    recorder = new MediaRecorder(microphone);
    recorder.ondataavailable = (event) => pieces.push(event.data);
    recorder.onstop = () => {
        ...
        sendRecording(new Blob(pieces, { type: "audio/webm" }));
    };
    recorder.start();
    micButton.classList.add("recording");          // button turns red
};
```

- **First click:** `getUserMedia` asks "Allow microphone?". Then `MediaRecorder`, the browser's built-in recorder, starts recording, and the button turns red.
- **Second click:** recording stops. The sound pieces are joined into one file (`Blob`) and passed to `sendRecording`.
- While you speak, `showVoice` measures how loud the microphone is 10 times a second. It moves the red bars and shows a message, such as "I can hear you".
- `sendRecording` sends the file to `/api/stt/` with `post`. On the server, `stt.py` (faster-whisper) turns it into text, and JavaScript puts the words in the question box.

**Say this:** "The first click turns on the browser's recorder and the button turns red. The second click stops it, and JavaScript sends the recording to `/api/stt/`. Roshni's `stt.py` turns it into text, and the words appear in the question box."

---

## Part 6: The Listen button (text-to-speech)

```js
button.onclick = async () => {
    ...
    const response = await fetch("/api/tts/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text }),
    });
    const audio = new Audio(URL.createObjectURL(await response.blob()));
    audio.play();
};
```

- Sends the answer text to `/api/tts/`.
- On the server, Emman's `tts.py` removes the symbols and makes a `.wav` sound file.
- `new Audio(...)` makes a sound player in the browser, and `play()` plays it.
- Clicking again stops it, and only one answer talks at a time (`stopPlaying`).

**Say this:** "The Listen button sends the answer to `/api/tts/`. Emman's `tts.py` turns it into a sound file, and JavaScript plays it in the browser."

---

## Part 7: Saved chats on the left

| Function | What it does | Server address |
|---|---|---|
| `loadChats()` | Gets all saved chats and draws the list | `GET /api/chats/` |
| `openChat(id)` | Loads one old chat and shows all its messages | `GET /api/chats/<id>/` |
| `newChat()` | Clears the screen for a new chat | none |
| `deleteChat(id)` | Asks "Delete this chat?", then deletes it | `DELETE /api/chats/<id>/` |

The last line of the file, `newChat();`, runs when the page first opens, so you start with an empty chat.

**Say this:** "These functions handle the chat history on the left. They load the list from the SQLite database through Flask, open an old chat, or delete one."

---

## Questions you might be asked

**Why do we need JavaScript? Can HTML not do it?**
> "HTML only shows the page. With HTML alone, every request reloads the whole page. JavaScript sends the request in the background with `fetch` and adds the answer to the page, so the chat stays smooth."

**Where is the AI in the JavaScript?**
> "There is no AI in the JavaScript. JavaScript only carries messages. The AI, RAG, speech-to-text and text-to-speech all run in Python on the server."

**What is `fetch`?**
> "It sends a request to our Flask server and gets the reply, like sending a message and waiting for the answer."

**What do `async` and `await` mean?**
> "The server needs a few seconds to answer. `await` tells the code to wait for the answer before it continues, and a function that waits is marked `async`."

**What is JSON?**
> "A simple text format for sending data, like `{"question": "What is BI?"}`. JavaScript sends JSON to Flask, and Flask sends JSON back."

**Why is the `chat_id` sent with each question?**
> "So the server knows which conversation the question belongs to. It saves the question and answer there, and the AI can read the earlier messages for follow-up questions."

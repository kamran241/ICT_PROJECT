// SmartBot browser code: send questions, show answers, list saved chats, upload PDFs.
// This file runs in the browser (not on the server). It talks to app.py with fetch():
//   /api/chat/   ask a question        /api/pdf/  upload a PDF
//   /api/chats/  saved chats           /api/stt/  voice -> text      /api/tts/  text -> voice

// Find the parts of the page (templates/index.html) we need, by their id.
const messages = document.getElementById("messages"); // the area where the chat bubbles appear
const chatList = document.getElementById("chat-list"); // the list of saved chats on the left
const chatTitle = document.getElementById("chat-title"); // the title above the chat
const questionBox = document.getElementById("question"); // the box where you type your question

let chatId = null; // null = new chat, not saved yet

// Send data to the server and read its reply. Used by: ask a question, upload a PDF, the mic.
// body = a FormData (a file) or a normal object (sent as JSON text).
// Gives back { ok, data }: ok = true if it worked; data = the server's reply.
async function post(url, body) {
    const isFile = body instanceof FormData; // files are sent as they are; everything else as JSON
    const response = await fetch(url, {
        method: "POST", // we are sending data
        headers: isFile ? {} : { "Content-Type": "application/json" }, // tell the server it is JSON
        body: isFile ? body : JSON.stringify(body), // turn the object into JSON text
    });
    // Read the reply. If it is not valid JSON (for example the server crashed), use an error message.
    const data = await response.json().catch(() => ({ error: "Something went wrong." }));
    return { ok: response.ok, data: data };
}

// Add one message bubble to the screen
// type = "user" (your question) or "bot" (the answer); sources = the PDF pages used.
function addMessage(type, text, sources = []) {
    const bubble = document.createElement("div"); // make a new empty box
    bubble.className = "message " + type; // give it a style (user bubbles and bot bubbles look different)

    if (type === "bot") {
        // Show each line of the answer as a paragraph; **text** becomes bold
        for (const line of text.split("\n")) { // go through the answer line by line
            if (!line.trim()) continue; // skip empty lines
            const p = document.createElement("p"); // make a paragraph
            // remove "#" heading marks at the start of the line.
            // textContent puts in plain text only, so no HTML from the answer can run (safe).
            p.textContent = line.replace(/^#+\s*/, "");
            // turn **word** into a bold word
            p.innerHTML = p.innerHTML.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
            bubble.append(p); // put the paragraph into the bubble
        }
    } else {
        bubble.textContent = text; // your question is shown exactly as you typed it
    }

    if (sources.length > 0) { // the answer came from PDF pages: show which ones
        const from = document.createElement("div");
        from.className = "sources";
        // for example: "From: notes.pdf page 3, notes.pdf page 5"
        from.textContent = "From: " + sources.map((s) => `${s.source} page ${s.page}`).join(", ");
        bubble.append(from);
    }

    // Every answer gets a "Listen" button that reads it out loud
    if (type === "bot") {
        bubble.append(listenButton(text));
    }

    messages.append(bubble); // show the bubble on the page
    messages.scrollTop = messages.scrollHeight; // scroll down so the newest message is visible
    return bubble; // give the bubble back (used to remove the "Thinking..." bubble later)
}

// ---------- Listen to an answer (text-to-speech, eman_saeed/tts.py) ----------
let nowPlaying = null; // the answer being read out right now: { audio, button }

// Stop the answer that is being read out (if any)
function stopPlaying() {
    if (nowPlaying) { // something is playing
        nowPlaying.audio.pause(); // stop the sound
        nowPlaying.button.textContent = "🔊 Listen"; // change its button back to "Listen"
        nowPlaying = null; // nothing is playing now
    }
}

// A "Listen" button: asks the server to turn the answer into speech, then plays it
function listenButton(text) {
    const button = document.createElement("button"); // make a new button
    button.className = "listen";
    button.textContent = "🔊 Listen";

    // What happens when the button is clicked. "async" lets us wait for the server with "await".
    button.onclick = async () => {
        // Was this same answer already playing? Then this click means "stop".
        const wasPlayingThis = nowPlaying && nowPlaying.button === button;
        stopPlaying(); // only one answer talks at a time
        if (wasPlayingThis) return; // this click meant "stop"

        button.textContent = "⏳ Loading..."; // making the voice takes a moment
        // Send the answer text to the server (app.py -> eman_saeed/tts.py)
        const response = await fetch("/api/tts/", {
            method: "POST", // we are sending data
            headers: { "Content-Type": "application/json" }, // the data is JSON
            body: JSON.stringify({ text: text }), // turn {text: "..."} into JSON text
        });
        if (!response.ok) { // the server reported a problem
            button.textContent = "🔊 Listen";
            alert("Sorry, the answer could not be read out.");
            return;
        }

        // The server sends back a .wav file: play it
        // blob() = the raw sound file; createObjectURL gives it a temporary address the player can use.
        const audio = new Audio(URL.createObjectURL(await response.blob()));
        audio.onended = stopPlaying; // finished talking: show "Listen" again
        nowPlaying = { audio: audio, button: button }; // remember what is playing
        button.textContent = "⏹ Stop"; // clicking again now stops it
        audio.play(); // start talking
    };
    return button;
}

// The greeting shown in an empty, new chat.
function showWelcome() {
    messages.innerHTML = '<div class="welcome"><h2>Hi! Upload a PDF and ask me about it.</h2></div>';
}

// ---------- Saved chats in the left panel ----------
// Ask the server for all saved chats and draw the list on the left.
async function loadChats() {
    // fetch() asks the server; .json() reads the answer as data. Each "await" waits for one step.
    const data = await (await fetch("/api/chats/")).json();
    chatList.innerHTML = ""; // clear the old list first
    for (const chat of data.chats) { // one list item per chat
        const item = document.createElement("li");
        if (chat.id === chatId) item.className = "active"; // highlight the chat that is open now

        const title = document.createElement("span");
        title.textContent = chat.title; // the chat's title (its first question)
        title.onclick = () => openChat(chat.id, chat.title); // click the title: open that chat

        const remove = document.createElement("button"); // the small delete button
        remove.textContent = "✕";
        remove.title = "Delete chat"; // text shown when the mouse is over the button
        remove.onclick = () => deleteChat(chat.id);

        item.append(title, remove); // put the title and the delete button in the list item
        chatList.append(item); // add the item to the list
    }
}

// Open an old chat: load all its messages from the server and show them.
async function openChat(id, title) {
    const data = await (await fetch(`/api/chats/${id}/`)).json();
    chatId = id; // new questions now go into this chat
    chatTitle.textContent = title;
    messages.innerHTML = ""; // clear the screen
    for (const m of data.messages) { // show every saved message again
        addMessage(m.role === "user" ? "user" : "bot", m.content, m.sources);
    }
    loadChats(); // redraw the list so this chat is highlighted
}

// Start a fresh chat (it is saved only after the first answer).
function newChat() {
    chatId = null;
    chatTitle.textContent = "New chat";
    showWelcome();
    loadChats();
}

// Delete a chat after asking "are you sure?".
async function deleteChat(id) {
    if (!confirm("Delete this chat?")) return; // the user clicked Cancel
    await fetch(`/api/chats/${id}/`, { method: "DELETE" }); // ask the server to delete it
    if (id === chatId) newChat(); // we deleted the open chat: start a new one
    else loadChats(); // otherwise just redraw the list
}

document.getElementById("new-chat").onclick = newChat; // the "New chat" button

// ---------- Ask a question ----------
// Runs when you press Send (or Enter) in the question form.
document.getElementById("chat-form").onsubmit = async (event) => {
    event.preventDefault(); // stop the page from reloading
    const question = questionBox.value.trim(); // the typed question, without extra spaces
    if (!question) return; // empty question: do nothing

    if (chatId === null) messages.innerHTML = ""; // remove the welcome text
    addMessage("user", question); // show your question
    questionBox.value = ""; // empty the box for the next question
    const waiting = addMessage("bot waiting", "Thinking..."); // "waiting" = no Listen button

    // Send the question to the server. This runs RAG: find the pieces, then the AI answers.
    // chat_id tells the server which chat this question belongs to.
    const { ok, data } = await post("/api/chat/", { question: question, chat_id: chatId });
    waiting.remove(); // remove the "Thinking..." bubble

    if (!ok) { // the server reported a problem: show it in a red bubble
        addMessage("bot error", data.error);
        return;
    }
    addMessage("bot", data.answer, data.sources); // show the answer and its pages
    if (chatId === null) { // this was the first question of a new chat
        chatId = data.chat_id; // remember the id the server gave the new chat
        chatTitle.textContent = question; // the first question becomes the title
    }
    loadChats(); // redraw the list (new chat, or this chat moved to the top)
};

// ---------- Upload a PDF ----------
const pdfFile = document.getElementById("pdf-file"); // the hidden file picker
const uploadStatus = document.getElementById("upload-status"); // the text under the upload button

// Runs when you choose a file.
pdfFile.onchange = async () => {
    const form = new FormData(); // FormData = the way to send a file to the server
    form.append("file", pdfFile.files[0]); // add the chosen file, named "file" (app.py reads this name)
    uploadStatus.textContent = "Reading the PDF...";

    // Send the file. The server reads, cuts and saves it (RAG steps 1-2).
    const { ok, data } = await post("/api/pdf/", form);
    // Success: "notes.pdf is ready!"; failure: show the server's error message.
    uploadStatus.textContent = ok ? `${data.filename} is ready!` : data.error;
    pdfFile.value = ""; // clear the picker, so the same file can be chosen again
};

// ---------- Speak your question (speech-to-text) ----------
const micButton = document.getElementById("mic-button"); // the microphone button
let recorder = null; // the browser's voice recorder, null when not recording
let pieces = []; // the recorded sound arrives in small pieces
const micStatus = document.getElementById("mic-status"); // the line above the question box
const micText = document.getElementById("mic-text"); // its message
const micTime = document.getElementById("mic-time"); // its timer

// Measure how loud the voice is 10 times a second and show it, so you can see that the mic works.
// Gives back a function that stops the measuring.
function showVoice(microphone) {
    const audio = new AudioContext(); // the browser's sound tools
    const meter = audio.createAnalyser(); // a tool that lets us look at the sound
    audio.createMediaStreamSource(microphone).connect(meter); // microphone -> meter
    const sound = new Uint8Array(meter.fftSize); // the latest bit of sound goes in here
    const startTime = Date.now();
    let quiet = 15; // how long it has been quiet, in tenths of a second

    const timer = setInterval(() => {
        meter.getByteTimeDomainData(sound); // silence = 128, louder sound = further from 128
        const loudness = (Math.max(...sound) - 128) / 128; // 0 = silent, 1 = very loud
        micStatus.style.setProperty("--level", Math.min(loudness * 4, 1)); // move the bars
        micTime.textContent = Math.floor((Date.now() - startTime) / 1000) + "s";

        quiet = loudness > 0.04 ? 0 : quiet + 1; // 0.04 = real voice; raise it in a noisy room
        if (quiet < 15) micText.textContent = "I can hear you... click Stop when you finish";
        else if (quiet < 50) micText.textContent = "Listening... please speak";
        else micText.textContent = "I cannot hear you. Speak louder or check your microphone";
    }, 100);

    return () => {
        clearInterval(timer); // stop measuring
        audio.close();
        micStatus.style.setProperty("--level", 0); // bars go flat
        micTime.textContent = "";
    };
}

micButton.onclick = async () => {
    // Second click: stop recording (the "onstop" code below then runs)
    if (recorder) {
        recorder.stop();
        return;
    }

    // First click: ask to use the microphone and start recording
    // The browser shows "Allow microphone?". If the user says no, we get null.
    const microphone = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    if (!microphone) {
        alert("Please allow the microphone to speak your question.");
        return;
    }
    const stopShowingVoice = showVoice(microphone); // start the moving bars
    micStatus.hidden = false; // show the line above the question box
    recorder = new MediaRecorder(microphone); // the browser's built-in recorder
    pieces = []; // start with no sound
    recorder.ondataavailable = (event) => pieces.push(event.data); // keep every piece of sound
    // Runs after recording stops:
    recorder.onstop = () => {
        microphone.getTracks().forEach((track) => track.stop()); // turn the microphone off
        stopShowingVoice(); // stop the moving bars
        recorder = null; // not recording any more
        micButton.classList.remove("recording"); // button goes back to normal colour
        micButton.textContent = "🎤";
        // Glue the pieces into one sound file (.webm) and send it to the server.
        sendRecording(new Blob(pieces, { type: "audio/webm" }));
    };
    recorder.start(); // start recording
    micButton.classList.add("recording"); // button turns red
    micButton.textContent = "Stop"; // so it is clear how to finish
};

// Send the recording to the server and put the words in the question box
async function sendRecording(recording) {
    questionBox.value = "";
    micText.textContent = "Turning your voice into text..."; // message while we wait

    const form = new FormData();
    form.append("audio", recording); // named "audio" (app.py reads this name)
    // The server turns the sound into words (app.py -> roshani_saeed/stt.py).
    // If the server cannot be reached, show a message instead of waiting forever.
    const { ok, data } = await post("/api/stt/", form)
        .catch(() => ({ ok: false, data: { error: "Could not reach the server." } }));

    micStatus.hidden = true; // finished: hide the line again
    if (ok) {
        questionBox.value = data.text; // check the text, then press Send
        questionBox.focus(); // put the cursor in the box
    } else {
        alert(data.error); // for example: no speech was found
    }
}

newChat(); // when the page first opens: start with an empty new chat

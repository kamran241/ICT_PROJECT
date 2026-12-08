// SmartBot browser code: send questions, show answers, list saved chats, upload PDFs.

const messages = document.getElementById("messages");
const chatList = document.getElementById("chat-list");
const chatTitle = document.getElementById("chat-title");
const questionBox = document.getElementById("question");

let chatId = null; // null = new chat, not saved yet

// Add one message bubble to the screen
function addMessage(type, text, sources = []) {
    const bubble = document.createElement("div");
    bubble.className = "message " + type;

    if (type === "bot") {
        // Show each line of the answer as a paragraph; **text** becomes bold
        for (const line of text.split("\n")) {
            if (!line.trim()) continue;
            const p = document.createElement("p");
            p.textContent = line.replace(/^#+\s*/, "");
            p.innerHTML = p.innerHTML.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
            bubble.append(p);
        }
    } else {
        bubble.textContent = text;
    }

    if (sources.length > 0) {
        const from = document.createElement("div");
        from.className = "sources";
        from.textContent = "From: " + sources.map((s) => `${s.source} page ${s.page}`).join(", ");
        bubble.append(from);
    }

    messages.append(bubble);
    messages.scrollTop = messages.scrollHeight;
    return bubble;
}

function showWelcome() {
    messages.innerHTML = '<div class="welcome"><h2>Hi! Upload a PDF and ask me about it.</h2></div>';
}

// ---------- Saved chats in the left panel ----------
async function loadChats() {
    const data = await (await fetch("/api/chats/")).json();
    chatList.innerHTML = "";
    for (const chat of data.chats) {
        const item = document.createElement("li");
        if (chat.id === chatId) item.className = "active";

        const title = document.createElement("span");
        title.textContent = chat.title;
        title.onclick = () => openChat(chat.id, chat.title);

        const remove = document.createElement("button");
        remove.textContent = "✕";
        remove.title = "Delete chat";
        remove.onclick = () => deleteChat(chat.id);

        item.append(title, remove);
        chatList.append(item);
    }
}

async function openChat(id, title) {
    const data = await (await fetch(`/api/chats/${id}/`)).json();
    chatId = id;
    chatTitle.textContent = title;
    messages.innerHTML = "";
    for (const m of data.messages) {
        addMessage(m.role === "user" ? "user" : "bot", m.content, m.sources);
    }
    loadChats();
}

function newChat() {
    chatId = null;
    chatTitle.textContent = "New chat";
    showWelcome();
    loadChats();
}

async function deleteChat(id) {
    if (!confirm("Delete this chat?")) return;
    await fetch(`/api/chats/${id}/`, { method: "DELETE" });
    if (id === chatId) newChat();
    else loadChats();
}

document.getElementById("new-chat").onclick = newChat;

// ---------- Ask a question ----------
document.getElementById("chat-form").onsubmit = async (event) => {
    event.preventDefault(); // stop the page from reloading
    const question = questionBox.value.trim();
    if (!question) return;

    if (chatId === null) messages.innerHTML = ""; // remove the welcome text
    addMessage("user", question);
    questionBox.value = "";
    const waiting = addMessage("bot", "Thinking...");

    const response = await fetch("/api/chat/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question, chat_id: chatId }),
    });
    const data = await response.json().catch(() => ({ error: "Something went wrong." }));
    waiting.remove();

    if (!response.ok) {
        addMessage("bot error", data.error);
        return;
    }
    addMessage("bot", data.answer, data.sources);
    if (chatId === null) {
        chatId = data.chat_id;
        chatTitle.textContent = question;
    }
    loadChats();
};

// ---------- Upload a PDF ----------
const pdfFile = document.getElementById("pdf-file");
const uploadStatus = document.getElementById("upload-status");

pdfFile.onchange = async () => {
    const form = new FormData();
    form.append("file", pdfFile.files[0]);
    uploadStatus.textContent = "Reading the PDF...";

    const response = await fetch("/api/pdf/", { method: "POST", body: form });
    const data = await response.json().catch(() => ({ error: "Something went wrong." }));
    uploadStatus.textContent = response.ok ? `${data.filename} is ready!` : data.error;
    pdfFile.value = "";
};

newChat();

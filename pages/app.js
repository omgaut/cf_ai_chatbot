const logEl = document.querySelector("#log");
const memoryEl = document.querySelector("#memory");
const workflowEl = document.querySelector("#workflow");
const inputEl = document.querySelector("#input");
const sendBtn = document.querySelector("#send");
const newSessionBtn = document.querySelector("#new-session");
const voiceBtn = document.querySelector("#voice-btn");

let sessionId = null;
let recognition = null;
let speaking = false;

const storeSession = (id) => {
  sessionId = id;
  localStorage.setItem("cf-ai-session", id);
};

const loadSession = () => {
  const saved = localStorage.getItem("cf-ai-session");
  if (saved) sessionId = saved;
};

loadSession();

const addMessage = (role, text) => {
  const bubble = document.createElement("div");
  bubble.className = `bubble ${role}`;
  bubble.textContent = text;
  logEl.appendChild(bubble);
  logEl.scrollTop = logEl.scrollHeight;
};

const renderMemory = (history = []) => {
  memoryEl.innerHTML = history
    .map((m) => `<div class="mem-row"><strong>${m.role}:</strong> ${escapeHtml(m.content)}</div>`)
    .join("") || "<div class='hint'>Start chatting to build context.</div>";
};

const renderWorkflow = (steps = []) => {
  workflowEl.innerHTML = steps.length
    ? steps.map((s) => `<div>${s}</div>`).join("")
    : "<div class='hint'>We will show each orchestration step here.</div>";
};

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function ensureSession() {
  if (sessionId) return sessionId;
  const res = await fetch("/api/session", { method: "POST" });
  const data = await res.json();
  storeSession(data.sessionId);
  return data.sessionId;
}

async function sendMessage() {
  const text = inputEl.value.trim();
  if (!text) return;
  inputEl.value = "";
  addMessage("user", text);
  renderWorkflow(["pending:contact-worker"]);

  await ensureSession();

  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sessionId, message: text }),
  });

  const data = await res.json();
  if (data.sessionId) storeSession(data.sessionId);

  addMessage("assistant", data.reply || "No response");
  renderWorkflow(data.steps || []);
  await fetchMemory();

  if (!speaking) speak(data.reply);
}

async function fetchMemory() {
  await ensureSession();
  const res = await fetch(`/api/history?sessionId=${sessionId}`);
  if (!res.ok) return;
  const data = await res.json();
  renderMemory(data.history);
}

sendBtn.addEventListener("click", sendMessage);
inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

newSessionBtn.addEventListener("click", async () => {
  await fetch("/api/session", { method: "POST" })
    .then((r) => r.json())
    .then((d) => storeSession(d.sessionId));
  logEl.innerHTML = "";
  renderMemory([]);
  renderWorkflow([]);
  await fetchMemory();
});

function setupVoice() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return;
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = "en-US";

  recognition.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    inputEl.value = transcript;
    voiceBtn.classList.remove("active");
  };

  recognition.onend = () => voiceBtn.classList.remove("active");

  voiceBtn.addEventListener("click", () => {
    voiceBtn.classList.add("active");
    recognition.start();
  });
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = 1;
  speechSynthesis.cancel();
  speechSynthesis.speak(utter);
}

setupVoice();
renderMemory();
renderWorkflow();
ensureSession().then(fetchMemory);

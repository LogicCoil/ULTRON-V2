const API_KEY_STORAGE = "ultron-gemini-api-key";
const CHAT_STORAGE = "ultron-chat-history";
const MODEL = "gemini-2.5-flash";
const SYSTEM_INSTRUCTION = "You are ULTRON, a capable, friendly personal AI assistant. Be clear, useful, and honest about your limitations. You cannot directly control the user's device, access their files, or take actions outside this chat unless a connected tool explicitly provides that ability.";

const form = document.querySelector("#chat-form");
const input = document.querySelector("#message-input");
const messages = document.querySelector("#messages");
const welcome = document.querySelector("#welcome");
const sendButton = document.querySelector("#send-button");
const settingsDialog = document.querySelector("#settings-dialog");
const settingsForm = document.querySelector("#settings-form");
const apiKeyInput = document.querySelector("#api-key");
const connection = document.querySelector(".connection");
const connectionLabel = document.querySelector("#connection-label");
const voiceStatus = document.querySelector("#voice-status");
const micButton = document.querySelector("#mic-button");
const removeKeyButton = document.querySelector("#remove-key");

let apiKey = localStorage.getItem(API_KEY_STORAGE) || "";
let history = loadHistory();
let busy = false;
let recognition = null;
let speakResponses = false;

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_STORAGE) || "[]");
    return Array.isArray(saved)
      ? saved.filter((item) => item && ["user", "model"].includes(item.role) && typeof item.text === "string")
      : [];
  } catch {
    return [];
  }
}

function saveHistory() {
  localStorage.setItem(CHAT_STORAGE, JSON.stringify(history));
}

function setConnected(connected) {
  connection.classList.toggle("connected", connected);
  connectionLabel.textContent = connected ? "GEMINI CONNECTED" : "NOT CONNECTED";
}

function setWelcomeVisibility() {
  welcome.hidden = history.length > 0;
}

function addMessage(role, text, { persist = true } = {}) {
  const row = document.createElement("article");
  row.className = `message ${role === "user" ? "user" : "assistant"}`;
  const avatar = document.createElement("span");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "YOU" : "U";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  row.append(avatar, bubble);
  messages.append(row);
  messages.scrollTop = messages.scrollHeight;
  if (persist) {
    history.push({ role, text });
    saveHistory();
    setWelcomeVisibility();
  }
  return row;
}

function addTypingIndicator() {
  const row = addMessage("model", "", { persist: false });
  row.classList.add("loading");
  const bubble = row.querySelector(".bubble");
  bubble.setAttribute("aria-label", "ULTRON is thinking");
  const dots = document.createElement("span");
  dots.className = "typing-dots";
  dots.innerHTML = "<span></span><span></span><span></span>";
  bubble.append(dots);
  return row;
}

function renderHistory() {
  messages.replaceChildren();
  for (const item of history) addMessage(item.role, item.text, { persist: false });
  setWelcomeVisibility();
}

async function sendMessage(text) {
  const prompt = text.trim();
  if (!prompt || busy) return;
  if (!apiKey) {
    settingsDialog.showModal();
    apiKeyInput.focus();
    voiceStatus.textContent = "Add your Gemini API key to start chatting.";
    return;
  }

  busy = true;
  sendButton.disabled = true;
  voiceStatus.textContent = "";
  addMessage("user", prompt);
  const typing = addTypingIndicator();
  const contents = history.map(({ role, text: message }) => ({
    role,
    parts: [{ text: message }]
  }));

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
      })
    });
    const data = await response.json();
    if (!response.ok) {
      const message = data?.error?.message || `Gemini returned HTTP ${response.status}.`;
      throw new Error(message);
    }
    const answer = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();
    if (!answer) throw new Error("Gemini returned an empty response. Please try again.");
    typing.remove();
    addMessage("model", answer);
    if (speakResponses && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(answer));
    }
  } catch (error) {
    typing.remove();
    addMessage("model", `I couldn't complete that request: ${error.message}`);
  } finally {
    busy = false;
    sendButton.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value;
  input.value = "";
  input.style.height = "auto";
  sendMessage(text);
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 170)}px`;
});

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = button.dataset.prompt;
    form.requestSubmit();
  });
});

document.querySelector("#settings-button").addEventListener("click", () => {
  apiKeyInput.value = apiKey;
  removeKeyButton.classList.toggle("visible", Boolean(apiKey));
  settingsDialog.showModal();
});

document.querySelector("#close-settings").addEventListener("click", () => settingsDialog.close());

settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const key = apiKeyInput.value.trim();
  if (!key) {
    apiKeyInput.focus();
    return;
  }
  apiKey = key;
  localStorage.setItem(API_KEY_STORAGE, apiKey);
  setConnected(true);
  settingsDialog.close();
  voiceStatus.textContent = "Connected. Ask me anything.";
  input.focus();
});

removeKeyButton.addEventListener("click", () => {
  apiKey = "";
  localStorage.removeItem(API_KEY_STORAGE);
  setConnected(false);
  settingsDialog.close();
  voiceStatus.textContent = "Saved API key removed from this browser.";
});

document.querySelector("#clear-button").addEventListener("click", () => {
  if (busy) return;
  history = [];
  saveHistory();
  renderHistory();
  voiceStatus.textContent = "Conversation cleared.";
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = navigator.language || "en-US";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onstart = () => {
    micButton.classList.add("listening");
    voiceStatus.textContent = "LISTENING — SPEAK NOW";
  };
  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript.trim();
    if (transcript) {
      input.value = transcript;
      speakResponses = true;
      form.requestSubmit();
    }
  };
  recognition.onerror = (event) => {
    voiceStatus.textContent = event.error === "not-allowed"
      ? "Microphone permission was denied. Allow access in your browser settings."
      : `Voice input unavailable: ${event.error}.`;
  };
  recognition.onend = () => micButton.classList.remove("listening");
  micButton.addEventListener("click", () => {
    if (busy) return;
    try {
      speakResponses = true;
      recognition.start();
    } catch (error) {
      if (error.name !== "InvalidStateError") voiceStatus.textContent = "Could not start voice input. Try again.";
    }
  });
} else {
  micButton.disabled = true;
  micButton.title = "Voice input is not supported in this browser";
  micButton.setAttribute("aria-label", "Voice input is not supported in this browser");
}

setConnected(Boolean(apiKey));
renderHistory();

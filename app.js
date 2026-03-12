const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const languageSelect = document.getElementById("language");
const chatWindow = document.getElementById("chatWindow");
const statusText = document.getElementById("statusText");
const sendButton = document.getElementById("sendButton");
const quickPrompts = document.getElementById("quickPrompts");
const micButton = document.getElementById("micButton");

const languageSettings = {
  english: {
    speechSynthesis: "en-US"
  },
  tamil: {
    speechSynthesis: "ta-IN"
  },
  hindi: {
    speechSynthesis: "hi-IN"
  },
  telugu: {
    speechSynthesis: "te-IN"
  }
};

let isRecording = false;
let mediaStream = null;
let audioContext = null;
let processorNode = null;
let sourceNode = null;
let gainNode = null;
let audioChunks = [];
let recordingSampleRate = 44100;

function setStatus(text) {
  statusText.textContent = text;
}

function autoResize() {
  messageInput.style.height = "auto";
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 180)}px`;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function currentTimeLabel() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function setPrompt(text) {
  messageInput.value = text;
  autoResize();
  messageInput.focus();
}

function appendMessage(role, content, isHtml = false) {
  const article = document.createElement("article");
  article.className = `message ${role}`;

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const roleLabel = document.createElement("span");
  roleLabel.className = "message-role";
  roleLabel.textContent = role === "user" ? "You" : "Assistant";

  const timeLabel = document.createElement("span");
  timeLabel.className = "message-time";
  timeLabel.textContent = currentTimeLabel();

  meta.append(roleLabel, timeLabel);

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble[isHtml ? "innerHTML" : "textContent"] = content;

  article.append(meta, bubble);
  chatWindow.appendChild(article);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function appendEmbeddedVideo(title, videoId, youtubeUrl) {
  const article = document.createElement("article");
  article.className = "message assistant";

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const roleLabel = document.createElement("span");
  roleLabel.className = "message-role";
  roleLabel.textContent = "Assistant";

  const timeLabel = document.createElement("span");
  timeLabel.className = "message-time";
  timeLabel.textContent = currentTimeLabel();

  meta.append(roleLabel, timeLabel);

  const card = document.createElement("div");
  card.className = "video-card";
  card.innerHTML = `
    <strong>${escapeHtml(title)}</strong>
    <p>Playing in the app now. If autoplay is blocked by your browser, use the button below.</p>
    <iframe
      src="https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0"
      title="${escapeHtml(title)}"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowfullscreen
    ></iframe>
    <div class="spotify-actions">
      <a class="spotify-link" href="${escapeHtml(youtubeUrl)}" target="_blank" rel="noreferrer">Open YouTube</a>
    </div>
  `;

  article.append(meta, card);
  chatWindow.appendChild(article);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function speakText(text) {
  if (!("speechSynthesis" in window) || !text) {
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = languageSettings[languageSelect.value]?.speechSynthesis || "en-US";
  window.speechSynthesis.speak(utterance);
}

function setMicState(recording) {
  isRecording = recording;
  micButton.classList.toggle("listening", recording);
  micButton.setAttribute("aria-pressed", String(recording));
  micButton.textContent = recording ? "Stop" : "Mic";
}

function flattenAudio(chunks) {
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Float32Array(totalLength);
  let offset = 0;

  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  return merged;
}

function encodeWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  function writeString(offset, value) {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index));
    }
  }

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

async function startRecording() {
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus("Audio recording is not supported in this browser.");
    return;
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    recordingSampleRate = audioContext.sampleRate;
    audioChunks = [];

    sourceNode = audioContext.createMediaStreamSource(mediaStream);
    processorNode = audioContext.createScriptProcessor(4096, 1, 1);
    gainNode = audioContext.createGain();
    gainNode.gain.value = 0;

    processorNode.onaudioprocess = (event) => {
      const channelData = event.inputBuffer.getChannelData(0);
      audioChunks.push(new Float32Array(channelData));
    };

    sourceNode.connect(processorNode);
    processorNode.connect(gainNode);
    gainNode.connect(audioContext.destination);

    setMicState(true);
    setStatus("Recording audio...");
  } catch (error) {
    setStatus("Mic permission denied or unavailable.");
  }
}

async function stopRecording() {
  if (!isRecording) {
    return;
  }

  setMicState(false);
  setStatus("Transcribing audio...");

  processorNode?.disconnect();
  sourceNode?.disconnect();
  gainNode?.disconnect();
  mediaStream?.getTracks().forEach((track) => track.stop());
  await audioContext?.close();

  processorNode = null;
  sourceNode = null;
  gainNode = null;
  mediaStream = null;
  audioContext = null;

  const wavBlob = encodeWav(flattenAudio(audioChunks), recordingSampleRate);
  audioChunks = [];

  try {
    const response = await fetch(`/transcribe-audio?language=${encodeURIComponent(languageSelect.value)}`, {
      method: "POST",
      headers: {
        "Content-Type": "audio/wav"
      },
      body: wavBlob
    });

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.detail || "Failed to transcribe audio.");
    }

    setPrompt(payload.transcript || "");
    setStatus(`Transcribed from ${payload.saved_to}`);

    if (payload.transcript) {
      await submitMessage(payload.transcript);
    }
  } catch (error) {
    setStatus(error.message || "Audio transcription failed.");
  }
}

async function submitMessage(rawText) {
  const text = rawText.trim();
  if (!text) {
    return;
  }

  appendMessage("user", text);
  messageInput.value = "";
  autoResize();

  sendButton.disabled = true;
  setStatus("Thinking...");

  try {
    const response = await fetch("/assistant", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        text,
        language: languageSelect.value
      })
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const data = await response.json();

    if (data.action === "play_music") {
      appendMessage("assistant", `Playing: ${data.title}`);
      appendEmbeddedVideo(data.title, data.video_id, data.youtube_url);
    } else {
      appendMessage("assistant", data.text || "No response received.");
      speakText(data.text);
    }

    setStatus("Ready");
  } catch (error) {
    appendMessage("assistant", "The chatbot API could not be reached. Check that the FastAPI server is running.");
    setStatus(error.message);
  } finally {
    sendButton.disabled = false;
  }
}

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await submitMessage(messageInput.value);
});

messageInput.addEventListener("input", autoResize);

messageInput.addEventListener("keydown", async (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    await submitMessage(messageInput.value);
  }
});

quickPrompts.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-prompt]");
  if (!button) {
    return;
  }
  await submitMessage(button.dataset.prompt || "");
});

micButton.addEventListener("click", async () => {
  if (isRecording) {
    await stopRecording();
    return;
  }

  await startRecording();
});

languageSelect.addEventListener("change", () => {
  const languageName = languageSelect.options[languageSelect.selectedIndex].text;
  setStatus(`Ready in ${languageName}`);
});

autoResize();

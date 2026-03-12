# 🌍 Multilingual Chatbot

![Python](https://img.shields.io/badge/Python-3.9-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-green)
![JavaScript](https://img.shields.io/badge/JavaScript-Frontend-yellow)
![License](https://img.shields.io/badge/License-MIT-orange)

A multilingual voice-enabled chatbot that allows users to interact using **text or speech**.  
The assistant can **search the web, explain topics, play music, tell time, and check weather information**.

---

# 🎥 Demo

<img width="1913" height="925" alt="image" src="https://github.com/user-attachments/assets/b71011a4-b676-47ca-8309-a2bf2e1597f0" />


Example interaction:

User: *"Play Celestial by Ed Sheeran"*  
Assistant: Searches YouTube and plays the song inside the chat.

---

# ✨ Features

🔍 **Web Search**  
Search the internet using DuckDuckGo.

📚 **Knowledge Lookup**  
Get explanations from Wikipedia.

🎵 **Music Playback**  
Search and play songs directly from YouTube.

🎤 **Voice Input**  
Speak to the chatbot using your microphone.

🌍 **Multilingual Support**

- English
- Tamil
- Hindi
- Telugu

⏰ **Utility Commands**

- Tell current time
- Check weather updates

---

# 🏗️ Architecture

## Backend

- Python
- FastAPI
- SpeechRecognition
- yt-dlp
- Wikipedia API
- DuckDuckGo Search

Responsibilities:

- Process user input
- Detect command intent
- Fetch data from APIs
- Return chatbot responses

---

## Frontend

- HTML
- CSS
- JavaScript

Features:

- Chat interface
- Voice recording
- Embedded YouTube player
- Real-time chat updates

---

# 📁 Project Structure

```
Multi-lingual-Chatbot
│
├── main.py          # FastAPI backend
├── index.html       # Chat UI
├── app.js           # Frontend logic
├── styles.css       # UI styling
├── run.bat          # Windows run script
├── start.ps1        # PowerShell script
└── mic_audio/       # Temporary audio storage
```

---

# 🚀 How to Run the Project

## 1️⃣ Clone the Repository

```
git clone https://github.com/paulgilbert641cse-cmyk/Multi-lingual-Chatbot.git
cd Multi-lingual-Chatbot
```

---

## 2️⃣ Install Python Dependencies

Make sure Python **3.8+** is installed.

```
pip install fastapi uvicorn speechrecognition yt-dlp wikipedia duckduckgo-search
```

---

## 3️⃣ Start the Server

Run the FastAPI application using **Uvicorn**:

```
uvicorn main:app --reload
```

---

## 4️⃣ Open the Chatbot

Open your browser and go to:

```
http://localhost:8000
```

---

# 🎯 Example Commands

Try asking the chatbot:

- Who is A. P. J. Abdul Kalam
- Play Arijit Singh songs
- Search AI news
- Tell me the time
- Explain machine learning

---

# 🔮 Future Improvements

- Add more languages
- Improve NLP for better intent detection
- Add conversation memory
- Deploy online
- Integrate AI language models

---

# 👨‍💻 Author

Paul Gilbert  

GitHub  
https://github.com/paulgilbert641cse-cmyk

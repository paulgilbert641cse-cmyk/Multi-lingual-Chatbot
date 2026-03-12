import time
import uuid
from pathlib import Path

import speech_recognition as sr
import yt_dlp
import wikipedia
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel
from duckduckgo_search import DDGS

app = FastAPI()
BASE_DIR = Path(__file__).resolve().parent
INDEX_FILE = BASE_DIR / "index.html"
APP_JS_FILE = BASE_DIR / "app.js"
STYLES_FILE = BASE_DIR / "styles.css"
TEMP_AUDIO_DIR = BASE_DIR / "mic_audio"

# -----------------------
# Language Profiles
# -----------------------

LANG_PROFILES = {
    "english": {
        "wiki": "en",
        "speech": "en-US",
        "fallback": "Sorry, I didn't understand. Try asking me to search, explain, play music, tell the time, or check the weather."
    },
    "tamil": {
        "wiki": "ta",
        "speech": "ta-IN",
        "fallback": "மன்னிக்கவும், நான் புரிந்துகொள்ளவில்லை. தேடு, விளக்கு, பாடல் போடு, நேரம், அல்லது வானிலை பற்றி கேளுங்கள்."
    },
    "hindi": {
        "wiki": "hi",
        "speech": "hi-IN",
        "fallback": "माफ कीजिए, मैं समझ नहीं पाया। मुझसे खोज, जानकारी, गाना चलाने, समय या मौसम के बारे में पूछिए।"
    },
    "telugu": {
        "wiki": "te",
        "speech": "te-IN",
        "fallback": "క్షమించండి, నేను అర్థం చేసుకోలేకపోయాను. శోధించమని, వివరించమని, పాట ప్లే చేయమని, సమయం లేదా వాతావరణం అడగండి."
    }
}

COMMAND_PATTERNS = {
    "music": [
        "play", "song", "music",
        "பாடு", "பாடல்", "இசை", "பிளே",
        "गाना", "गीत", "संगीत", "चलाओ", "बजाओ", "प्ले",
        "పాట", "సాంగ్", "మ్యూజిక్", "ప్లే", "వేయి"
    ],
    "wiki": [
        "who is", "what is", "tell me about", "explain",
        "யார்", "எது", "என்ன", "பற்றி சொல்", "விளக்கு",
        "कौन है", "क्या है", "के बारे में बताओ", "समझाओ",
        "ఎవరు", "ఏమిటి", "ఏంటి", "గురించి చెప్పు", "వివరించు"
    ],
    "search": [
        "search", "find", "look up",
        "தேடு", "கண்டுபிடி", "இணையத்தில் தேடு",
        "खोजो", "ढूंढो", "सर्च",
        "వెతుకు", "శోధించు", "సెర్చ్"
    ],
    "weather": [
        "weather", "temperature", "forecast",
        "வானிலை", "சூடான நிலை", "வெப்பநிலை",
        "मौसम", "तापमान", "पूर्वानुमान",
        "వాతావరణం", "ఉష్ణోగ్రత", "ఫోరకాస్ట్"
    ],
    "time": [
        "time", "clock",
        "நேரம்", "மணி",
        "समय", "घड़ी", "वक्त",
        "సమయం", "గడియారం", "టైమ్"
    ]
}

# -----------------------
# Request Format
# -----------------------

class Query(BaseModel):
    text: str
    language: str = "english"


@app.get("/")
def frontend():
    return FileResponse(INDEX_FILE)


@app.get("/app.js")
def app_js():
    return FileResponse(APP_JS_FILE, media_type="application/javascript")


@app.get("/styles.css")
def styles_css():
    return FileResponse(STYLES_FILE, media_type="text/css")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/transcribe-audio")
async def transcribe_audio(request: Request, language: str = "english"):
    audio_bytes = await request.body()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="No audio received.")

    profile = LANG_PROFILES.get(language, LANG_PROFILES["english"])
    lang_dir = TEMP_AUDIO_DIR / language
    lang_dir.mkdir(parents=True, exist_ok=True)

    file_path = lang_dir / f"{uuid.uuid4().hex}.wav"
    file_path.write_bytes(audio_bytes)

    recognizer = sr.Recognizer()

    try:
        with sr.AudioFile(str(file_path)) as source:
            audio_data = recognizer.record(source)

        transcript = recognizer.recognize_google(
            audio_data,
            language=profile["speech"]
        )
    except sr.UnknownValueError:
        raise HTTPException(status_code=422, detail="Could not understand the audio.")
    except sr.RequestError:
        raise HTTPException(status_code=503, detail="Transcription service is unavailable.")
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to process audio.")

    return {
        "transcript": transcript,
        "language": language,
        "saved_to": str(file_path.relative_to(BASE_DIR))
    }


# -----------------------
# YouTube Search
# -----------------------

def youtube_search(query):

    ydl_opts = {
        "quiet": True,
        "format": "bestaudio/best",
        "noplaylist": True
    }

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:

        info = ydl.extract_info(f"ytsearch:{query}", download=False)

        video = info["entries"][0]

    return {
        "title": video["title"],
        "video_id": video["id"],
        "url": f"https://www.youtube.com/watch?v={video['id']}&autoplay=1"
    }


# -----------------------
# Wikipedia Lookup
# -----------------------

def wiki_lookup(query, lang):

    try:

        wikipedia.set_lang(lang)

        page = wikipedia.page(query)

        return page.summary[:500]

    except:

        return None


# -----------------------
# DuckDuckGo Search
# -----------------------

def web_search(query):

    try:

        with DDGS() as ddgs:

            results = list(ddgs.text(query, max_results=3))

        if not results:
            return None

        return results[0]["body"]

    except:
        return None


# -----------------------
# Command Parser
# -----------------------

def remove_terms(text, terms):
    cleaned = text
    for term in terms:
        cleaned = cleaned.replace(term, " ")
    return " ".join(cleaned.split())


def parse_command(text):

    text = text.lower()

    if any(term in text for term in COMMAND_PATTERNS["music"]):

        query = remove_terms(text, COMMAND_PATTERNS["music"])
        if not query:
            query = text

        return "music", query

    if any(term in text for term in COMMAND_PATTERNS["wiki"]):

        topic = remove_terms(text, COMMAND_PATTERNS["wiki"])
        if not topic:
            topic = text

        return "wiki", topic

    if any(term in text for term in COMMAND_PATTERNS["search"]):

        query = remove_terms(text, COMMAND_PATTERNS["search"])
        if not query:
            query = text

        return "search", query

    if any(term in text for term in COMMAND_PATTERNS["weather"]):

        return "weather", None

    if any(term in text for term in COMMAND_PATTERNS["time"]):

        return "time", None

    return None, None


# -----------------------
# Assistant Endpoint
# -----------------------

@app.post("/assistant")

def assistant(query: Query):

    text = query.text

    profile = LANG_PROFILES.get(query.language, LANG_PROFILES["english"])
    lang = profile["wiki"]

    intent, value = parse_command(text)

    if intent == "music":

        video = youtube_search(value or text)

        return {
            "action": "play_music",
            "title": video["title"],
            "video_id": video["video_id"],
            "youtube_url": video["url"],
            "speech_language": profile["speech"]
        }

    if intent == "wiki":

        result = wiki_lookup(value, lang)

        if result:

            return {
                "action": "speak",
                "text": result,
                "speech_language": profile["speech"]
            }

    if intent == "search":

        result = web_search(value or text)

        if result:

            return {
                "action": "speak",
                "text": result,
                "speech_language": profile["speech"]
            }

    if intent == "weather":

        weather_query = {
            "english": "weather today",
            "tamil": "இன்றைய வானிலை",
            "hindi": "आज का मौसम",
            "telugu": "ఈరోజు వాతావరణం"
        }.get(query.language, "weather today")
        result = web_search(weather_query)

        return {
            "action": "speak",
            "text": result or profile["fallback"],
            "speech_language": profile["speech"]
        }

    if intent == "time":

        now = time.strftime("%I:%M %p")
        time_text = {
            "english": f"The time is {now}",
            "tamil": f"இப்போது நேரம் {now}",
            "hindi": f"अभी समय {now} है",
            "telugu": f"ఇప్పుడున్న సమయం {now}"
        }.get(query.language, f"The time is {now}")

        return {
            "action": "speak",
            "text": time_text,
            "speech_language": profile["speech"]
        }

    return {
        "action": "unknown",
        "text": profile["fallback"],
        "speech_language": profile["speech"]
    }

import os
import socket
import time
from dotenv import load_dotenv

load_dotenv()

# Prefer IPv4 on Windows hosts where broken IPv6 routes stall httpx TLS handshakes.
if os.name == "nt":
    _orig_getaddrinfo = socket.getaddrinfo

    def _ipv4_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
        return _orig_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)

    socket.getaddrinfo = _ipv4_getaddrinfo  # type: ignore[assignment]

TIMEOUT = 60  # seconds per call
TEMPORARY = (
    "503",
    "504",
    "UNAVAILABLE",
    "DEADLINE",
    "429",
    "RESOURCE_EXHAUSTED",
    "overloaded",
    "timed out",
    "Timeout",
)


# Gemini API integration
def _gemini(prompt, model):
    from google import genai
    from google.genai import types

    opts = types.HttpOptions(timeout=TIMEOUT * 1000)
    key = os.getenv("GEMINI_API_KEY")
    client = genai.Client(api_key=key, http_options=opts)
    response = client.models.generate_content(model=model, contents=prompt)
    return response.text


# Groq API integration
def _groq(prompt, model):
    from groq import Groq

    key = os.getenv("GROQ_API_KEY")
    client = Groq(api_key=key, timeout=TIMEOUT, max_retries=0)
    messages = [{"role": "user", "content": prompt}]
    response = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=0.2,
    )
    return response.choices[0].message.content


# Provider default models guaranteed to be available
DEFAULT_GROQ_MODELS = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"]
DEFAULT_GEMINI_MODELS = ["gemini-3.5-flash", "gemini-3.7-flash", "gemini-3.8-flash", "gemini-flash-latest"]

# Prompt injection handling: keep user prompts as plain text and let each
# provider decide how to interpret them. This layer does not execute user code.
def _models(env_name, defaults=None):
    raw = os.getenv(env_name, "")
    parsed = [m.strip() for m in raw.split(",") if m.strip()]
    if defaults:
        for d in defaults:
            if d not in parsed:
                parsed.append(d)
    return parsed or (defaults or [])


# Provider fallback order: primary provider first, then secondary providers.
def _attempts():
    gem = [("gemini", m) for m in _models("GEMINI_MODEL", DEFAULT_GEMINI_MODELS)]
    grq = [("groq", m) for m in _models("GROQ_MODEL", DEFAULT_GROQ_MODELS)]
    if os.getenv("PRIMARY", "groq").strip().lower() == "gemini":
        return gem + grq
    return grq + gem


# Fallback logic: try providers/models in order until one returns a valid answer.
def generate(prompt):
    errors = []
    for provider, model in _attempts():
        fn = _gemini if provider == "gemini" else _groq
        tag = provider + "/" + model
        for attempt in range(2):
            try:
                text = fn(prompt, model)
                if text:
                    return text
                errors.append(tag + ": empty response")
                break
            except Exception as e:
                msg = str(e)
                errors.append(tag + ": " + msg[:200])
                temporary = any(x in msg for x in TEMPORARY)
                if temporary and attempt == 0:
                    time.sleep(2)
                    continue
                break
    raise RuntimeError(" || ".join(errors))
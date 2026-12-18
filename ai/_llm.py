"""Shared client for the local Ollama server. Used by every ai/ service.

Local only: the only endpoint ever called is http://localhost:11434. Nothing is
sent to any hosted AI provider.

Env vars:
  SIQ_LLM_MODEL    model name (default qwen3.5:2b)
  SIQ_FORCE_CPU=1  run on CPU only ("num_gpu": 0), to measure laptop speed
  SIQ_LLM_TIMEOUT  seconds per request (default 180, generous for CPU)
"""
from __future__ import annotations

import os

import requests

OLLAMA_URL = "http://localhost:11434"
DEFAULT_MODEL = "qwen3.5:2b"


class LLMError(RuntimeError):
    """Ollama was unreachable or returned something unusable."""


def model_name() -> str:
    return os.environ.get("SIQ_LLM_MODEL") or DEFAULT_MODEL


def _timeout() -> float:
    try:
        return float(os.environ.get("SIQ_LLM_TIMEOUT", "180"))
    except ValueError:
        return 180.0


def available(model: str | None = None, timeout: float = 2.0) -> bool:
    """True if Ollama answers and the model is installed. Never raises."""
    model = model or model_name()
    try:
        r = requests.get(f"{OLLAMA_URL}/api/tags", timeout=timeout)
        r.raise_for_status()
        names = {m.get("name", "") for m in r.json().get("models", [])}
    except Exception:
        return False
    return model in names or f"{model}:latest" in names


def chat_json(messages: list[dict], schema: dict, *, model: str | None = None,
              num_predict: int = 400, num_ctx: int = 4096) -> str:
    """One non-streaming chat call constrained to ``schema``. Returns the raw reply text.

    ``think`` is always off: Qwen3-family models otherwise spend the whole output
    budget on hidden reasoning and return an empty answer.
    """
    options = {"temperature": 0, "num_ctx": num_ctx, "num_predict": num_predict}
    if os.environ.get("SIQ_FORCE_CPU") == "1":
        options["num_gpu"] = 0
    body = {"model": model or model_name(), "messages": messages, "stream": False,
            "think": False, "format": schema, "options": options}
    try:
        r = requests.post(f"{OLLAMA_URL}/api/chat", json=body, timeout=_timeout())
        r.raise_for_status()
        content = (r.json().get("message") or {}).get("content") or ""
    except Exception as exc:
        raise LLMError(f"Ollama request failed: {type(exc).__name__}: {exc}") from exc
    if not content.strip():
        raise LLMError("Ollama returned an empty reply")
    return content

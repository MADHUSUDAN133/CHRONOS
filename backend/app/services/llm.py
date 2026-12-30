from __future__ import annotations

import json
import logging
from typing import Any, Dict, Optional
import httpx

from app.config import settings

logger = logging.getLogger("chronos.llm")


class LLMService:
    """Configurable abstraction over Gemini, OpenAI, Ollama, and deterministic fallback."""

    def __init__(self) -> None:
        self.timeout = 25.0

    @property
    def active_provider(self) -> str:
        return settings.active_llm_provider()

    def status(self) -> Dict[str, Any]:
        return {
            "active_provider": self.active_provider,
            "configured_providers": settings.configured_llm_providers(),
            "gemini": {
                "configured": bool(settings.gemini_api_key),
                "model": settings.gemini_model,
            },
            "openai": {
                "configured": bool(settings.openai_api_key),
                "model": settings.openai_model,
            },
            "ollama": {
                "configured": bool(settings.ollama_base_url),
                "base_url": settings.ollama_base_url or "",
                "model": settings.ollama_model,
            },
            "mode_note": (
                "Using deterministic evidence-grounded analyzers (no external LLM key required)."
                if self.active_provider == "deterministic"
                else f"Connected provider preference: {self.active_provider}"
            ),
        }

    def generate_text(self, prompt: str, system: str = "") -> Optional[str]:
        """Generate text from configured provider. Returns None if unavailable or deterministic mode."""
        provider = self.active_provider
        if provider == "deterministic":
            return None
        try:
            if provider == "gemini" and settings.gemini_api_key:
                return self._call_gemini(prompt, system)
            if provider == "openai" and settings.openai_api_key:
                return self._call_openai(prompt, system)
            if provider == "ollama" and settings.ollama_base_url:
                return self._call_ollama(prompt, system)
        except Exception as exc:
            logger.warning("LLM provider '%s' failed, falling back to deterministic mode: %s", provider, exc)
        return None

    def _call_gemini(self, prompt: str, system: str) -> Optional[str]:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.gemini_model}:generateContent?key={settings.gemini_api_key}"
        )
        payload: Dict[str, Any] = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2},
        }
        if system:
            payload["systemInstruction"] = {"parts": [{"text": system}]}
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
            candidates = data.get("candidates") or []
            if candidates:
                parts = candidates[0].get("content", {}).get("parts", [])
                if parts:
                    return parts[0].get("text", "")
        return None

    def _call_openai(self, prompt: str, system: str) -> Optional[str]:
        url = "https://api.openai.com/v1/chat/completions"
        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.post(
                url,
                headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                json={"model": settings.openai_model, "messages": messages, "temperature": 0.2},
            )
            resp.raise_for_status()
            data = resp.json()
            choices = data.get("choices") or []
            if choices:
                return choices[0].get("message", {}).get("content", "")
        return None

    def _call_ollama(self, prompt: str, system: str) -> Optional[str]:
        url = f"{settings.ollama_base_url.rstrip('/')}/api/generate"
        full_prompt = f"{system}\n\n{prompt}" if system else prompt
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.post(
                url,
                json={"model": settings.ollama_model, "prompt": full_prompt, "stream": False},
            )
            resp.raise_for_status()
            return resp.json().get("response", "")


llm_service = LLMService()

"""
Provider-agnostic LLM and Embedding interface supporting OpenAI, Gemini, Ollama,
and Grounded Deterministic Verbalizers for GovReasonRAG.

Design Invariant:
GovReasonRAG decouples statutory reasoning from generative LLM stochasticity.
The statutory decision is 100% deterministic (AST rule engine + Evidence Contract gating).
The LLM serves strictly as a natural language surface verbalizer conditioned on verified facts.
"""

import os
import re
import json
import logging
import urllib.request
import urllib.parse
from typing import List, Dict, Any, Optional
from abc import ABC, abstractmethod


class BaseLLMProvider(ABC):
    @abstractmethod
    def generate(self, prompt: str, system_prompt: Optional[str] = None, **kwargs) -> str:
        pass


class BaseEmbeddingProvider(ABC):
    @abstractmethod
    def embed_query(self, text: str) -> List[float]:
        pass

    @abstractmethod
    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        pass


class GoogleGeminiLLM(BaseLLMProvider):
    def __init__(self, api_key: str, model_name: str = "gemini-1.5-flash"):
        self.api_key = api_key
        self.model_name = model_name

    def generate(self, prompt: str, system_prompt: Optional[str] = None, **kwargs) -> str:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model_name}:generateContent?key={self.api_key}"
        contents = []
        if system_prompt:
            contents.append({"role": "user", "parts": [{"text": f"System Directive: {system_prompt}"}]})
        contents.append({"role": "user", "parts": [{"text": prompt}]})

        data = json.dumps({"contents": contents}).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=10.0) as resp:
                res_data = json.loads(resp.read().decode("utf-8"))
                return res_data["candidates"][0]["content"]["parts"][0]["text"]
        except Exception as e:
            # Graceful fallback to deterministic verbalizer
            fallback = DeterministicPolicyLLM()
            return fallback.generate(prompt, system_prompt)


class OpenAILLM(BaseLLMProvider):
    def __init__(self, api_key: str, model_name: str = "gpt-4o-mini"):
        self.api_key = api_key
        self.model_name = model_name

    def generate(self, prompt: str, system_prompt: Optional[str] = None, **kwargs) -> str:
        url = "https://api.openai.com/v1/chat/completions"
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        data = json.dumps({"model": self.model_name, "messages": messages}).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=data,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.api_key}"
            }
        )
        try:
            with urllib.request.urlopen(req, timeout=10.0) as resp:
                res_data = json.loads(resp.read().decode("utf-8"))
                return res_data["choices"][0]["message"]["content"]
        except Exception as e:
            fallback = DeterministicPolicyLLM()
            return fallback.generate(prompt, system_prompt)


class DeterministicPolicyLLM(BaseLLMProvider):
    """
    Offline verbalizer used when no LLM is configured or an LLM call fails.
    It restates the verdict in the prompt and nothing else: it never guesses a reason
    or a missing field from keywords in the citizen's own text.
    """
    MESSAGES = {
        "ELIGIBLE": "Official Eligibility Confirmation is issued only by the administering department. The details you gave satisfy every rule encoded here for this scheme.",
        "CONDITIONALLY_ELIGIBLE": "The details you gave satisfy the rules encoded here, but other conditions still have to be confirmed on the official portal.",
        "INELIGIBLE": "Statutory Finding: at least one mandatory rule encoded for this scheme is not met. See the failed conditions for the exact rule.",
        "INSUFFICIENT_INFORMATION": "There is not enough information to decide. See the missing details listed with each scheme.",
    }

    def generate(self, prompt: str, system_prompt: Optional[str] = None, **kwargs) -> str:
        # The verdict follows the citizen's text in every prompt, so the last match is ours
        # even if the citizen typed "Verdict: ELIGIBLE".
        verdicts = re.findall(r"Verdict:\s*([A-Z_]+)", prompt)
        verdict = verdicts[-1] if verdicts else ""
        return self.MESSAGES.get(verdict, self.MESSAGES["INSUFFICIENT_INFORMATION"])


class SentenceTransformersEmbeddingProvider(BaseEmbeddingProvider):
    """
    Real neural embedding provider using HuggingFace sentence-transformers.
    Supports BAAI/bge-small-en-v1.5 and BAAI/bge-m3.
    """
    def __init__(self, model_name: Optional[str] = None):
        self.model_name = model_name or os.getenv("EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5")
        try:
            from sentence_transformers import SentenceTransformer
            self.model = SentenceTransformer(self.model_name)
            self.available = True
        except Exception as e:
            logging.getLogger(__name__).warning(
                "Embedding model %s not loaded (%s): retrieval runs on BM25 only. "
                "Install sentence-transformers to enable dense retrieval.", self.model_name, type(e).__name__
            )
            self.available = False
            self._fallback = MockMultilingualEmbedding()

    def embed_query(self, text: str) -> List[float]:
        if not self.available:
            return self._fallback.embed_query(text)
        embedding = self.model.encode(text, normalize_embeddings=True)
        return embedding.tolist()

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not self.available:
            return self._fallback.embed_documents(texts)
        if not texts:
            return []
        embeddings = self.model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
        return embeddings.tolist()


class LocalOllamaLLM(BaseLLMProvider):
    """
    Local offline LLM provider connecting to an Ollama instance (e.g., Llama-3.2, Mistral).
    """
    def __init__(self, model_name: str = "llama3.2", host: str = "http://127.0.0.1:11434"):
        self.model_name = os.getenv("OLLAMA_MODEL", model_name)
        self.host = os.getenv("OLLAMA_HOST", host).rstrip("/")

    def generate(self, prompt: str, system_prompt: Optional[str] = None, **kwargs) -> str:
        url = f"{self.host}/api/generate"
        payload = {
            "model": self.model_name,
            "prompt": prompt,
            "stream": False
        }
        if system_prompt:
            payload["system"] = system_prompt

        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30.0) as resp:
                res_data = json.loads(resp.read().decode("utf-8"))
                return res_data.get("response", "")
        except Exception:
            fallback = DeterministicPolicyLLM()
            return fallback.generate(prompt, system_prompt)


class MockMultilingualEmbedding(BaseEmbeddingProvider):
    """
    Fallback deterministic vector simulator.
    """
    def __init__(self, dimension: int = 384, available: bool = True):
        self.dimension = dimension
        self.available = available

    def _hash_vector(self, text: str) -> List[float]:
        import hashlib
        import math
        h = hashlib.sha256(text.encode("utf-8")).digest()
        raw = [float(b) / 255.0 for b in h]
        extended = (raw * (self.dimension // len(raw) + 1))[:self.dimension]
        norm = math.sqrt(sum(x * x for x in extended)) or 1.0
        return [x / norm for x in extended]

    def embed_query(self, text: str) -> List[float]:
        return self._hash_vector(text)

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return [self._hash_vector(t) for t in texts]


def _is_ollama_available(host: str = "http://127.0.0.1:11434") -> bool:
    try:
        req = urllib.request.Request(f"{host}/", method="HEAD")
        with urllib.request.urlopen(req, timeout=1.0):
            return True
    except Exception:
        try:
            req = urllib.request.Request(f"{host}/")
            with urllib.request.urlopen(req, timeout=1.0):
                return True
        except Exception:
            return False


def get_llm_provider(provider_type: Optional[str] = None) -> BaseLLMProvider:
    provider = provider_type or os.getenv("LLM_PROVIDER", "auto").lower()
    
    gemini_key = os.getenv("GEMINI_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")

    if (provider == "gemini") and gemini_key:
        return GoogleGeminiLLM(gemini_key)
    elif (provider == "openai") and openai_key:
        return OpenAILLM(openai_key)
    elif provider == "ollama" or (provider == "auto" and _is_ollama_available()):
        model = os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b")
        return LocalOllamaLLM(model_name=model)
    elif (provider == "auto") and gemini_key:
        return GoogleGeminiLLM(gemini_key)
    elif (provider == "auto") and openai_key:
        return OpenAILLM(openai_key)
        
    return DeterministicPolicyLLM()


def get_embedding_provider(provider_type: Optional[str] = None) -> BaseEmbeddingProvider:
    # DENSE_RETRIEVAL=off keeps retrieval on BM25 even if sentence-transformers is installed.
    if os.getenv("DENSE_RETRIEVAL", "auto").lower() == "off":
        return MockMultilingualEmbedding(available=False)
    model_name = provider_type or os.getenv("EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5")
    return SentenceTransformersEmbeddingProvider(model_name=model_name)

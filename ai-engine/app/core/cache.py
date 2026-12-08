import hashlib
import json
import time
from typing import Optional, Dict, Any, Tuple
import redis.asyncio as redis
from app.config import settings


class AnalysisCache:
    def __init__(self, redis_url: str):
        self.client = redis.from_url(redis_url, decode_responses=True, socket_connect_timeout=0.5)
        self._memory_fallback: Dict[str, Tuple[float, str]] = {}

    @staticmethod
    def compute_text_hash(text: str) -> str:
        normalized = " ".join(text.lower().split())
        return hashlib.sha256(normalized.encode("utf-8")).hexdigest()

    async def get(self, key: str) -> Optional[Dict[str, Any]]:
        full_key = f"saring:cache:{key}"
        try:
            raw = await self.client.get(full_key)
            if raw:
                return json.loads(raw)
        except Exception:
            entry = self._memory_fallback.get(full_key)
            if entry:
                expires_at, raw = entry
                if time.monotonic() < expires_at:
                    return json.loads(raw)
                self._memory_fallback.pop(full_key, None)
        return None

    async def set(self, key: str, payload: Dict[str, Any], ttl: int = settings.CACHE_TTL_SECONDS) -> None:
        full_key = f"saring:cache:{key}"
        serialized = json.dumps(payload, ensure_ascii=False)
        try:
            await self.client.setex(full_key, ttl, serialized)
        except Exception:
            self._memory_fallback[full_key] = (time.monotonic() + ttl, serialized)


cache = AnalysisCache(settings.REDIS_URL)

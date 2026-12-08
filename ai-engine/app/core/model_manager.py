import gc
import time
import asyncio
import onnxruntime as ort
from pathlib import Path
from typing import Dict, Any, Callable, Optional
from app.config import settings


class LazyModelManager:
    def __init__(self, idle_ttl_seconds: int = 300):
        self.idle_ttl = idle_ttl_seconds
        self._sessions: Dict[str, Any] = {}
        self._last_used: Dict[str, float] = {}
        self._loaders: Dict[str, Callable[[], Any]] = {}
        self._locks: Dict[str, asyncio.Lock] = {}

    def register(self, name: str, loader: Callable[[], Any]) -> None:
        self._loaders[name] = loader
        self._locks[name] = asyncio.Lock()

    def create_ort_session(self, model_path: Path) -> Optional[ort.InferenceSession]:
        if not model_path.exists():
            return None
        opts = ort.SessionOptions()
        opts.enable_mem_pattern = True
        opts.enable_cpu_mem_arena = True
        opts.intra_op_num_threads = 2
        return ort.InferenceSession(
            str(model_path),
            sess_options=opts,
            providers=["CPUExecutionProvider"],
        )

    async def get(self, name: str) -> Any:
        if name not in self._loaders:
            raise KeyError(f"Model '{name}' is not registered")

        async with self._locks[name]:
            if name not in self._sessions:
                loop = asyncio.get_running_loop()
                self._sessions[name] = await loop.run_in_executor(
                    None, self._loaders[name]
                )
            self._last_used[name] = time.monotonic()
            return self._sessions[name]

    async def hibernate_idle_models(self, keep_warm: Optional[set[str]] = None) -> list[str]:
        keep_warm = keep_warm or set()
        now = time.monotonic()
        unloaded = []
        for name in list(self._sessions.keys()):
            if name in keep_warm:
                continue
            if now - self._last_used.get(name, 0.0) > self.idle_ttl:
                async with self._locks[name]:
                    if name in self._sessions and (now - self._last_used.get(name, 0.0) > self.idle_ttl):
                        del self._sessions[name]
                        self._last_used.pop(name, None)
                        unloaded.append(name)
        if unloaded:
            gc.collect()
        return unloaded


model_manager = LazyModelManager(idle_ttl_seconds=settings.MODEL_IDLE_TTL_SECONDS)

import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.core.model_manager import model_manager
from app.api.routes import router


async def _hibernation_watchdog():
    keep_warm = {"phishing_embedder"}
    while True:
        await asyncio.sleep(45)
        await model_manager.hibernate_idle_models(keep_warm=keep_warm)


@asynccontextmanager
async def lifespan(app: FastAPI):
    watchdog_task = asyncio.create_task(_hibernation_watchdog())
    yield
    watchdog_task.cancel()


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": settings.APP_NAME}

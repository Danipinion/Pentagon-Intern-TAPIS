from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    APP_NAME: str = "SARING AI Engine"
    HOST: str = "0.0.0.0"
    PORT: int = 8001
    MODELS_DIR: Path = Path("models")
    REDIS_URL: str = "redis://localhost:6379/0"
    CACHE_TTL_SECONDS: int = 86400
    SEARXNG_URL: str = "http://localhost:8080"
    MODEL_IDLE_TTL_SECONDS: int = 300
    MAX_PDF_PAGES: int = 15
    MAX_VIDEO_KEYFRAMES: int = 8
    SCRAPE_TIMEOUT_SECONDS: float = 3.0
    MAX_SEARCH_URLS: int = 3
    CORS_ORIGINS: str = "*"

    class Config:
        env_file = ".env"


settings = Settings()

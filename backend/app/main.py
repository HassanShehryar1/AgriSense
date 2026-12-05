from fastapi import FastAPI

from app.api.auth import router as auth_router
from app.api.farms import router as farms_router
from app.api.users import router as users_router

app = FastAPI(title="AgriSense API", version="0.1.0")


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok", "service": "agrisense-api"}


app.include_router(auth_router)
app.include_router(users_router)
app.include_router(farms_router)
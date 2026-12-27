from dotenv import load_dotenv

load_dotenv()  # read backend/.env when running uvicorn directly

from fastapi import FastAPI  # noqa: E402

from app.api.activities import router as activities_router  # noqa: E402
from app.api.auth import router as auth_router  # noqa: E402
from app.api.farms import router as farms_router  # noqa: E402
from app.api.fields import router as fields_router  # noqa: E402
from app.api.seasons import router as seasons_router  # noqa: E402
from app.api.users import router as users_router  # noqa: E402
from app.api.dairy import router as dairy_router  # noqa: E402
from app.api.inventory import router as inventory_router  # noqa: E402
from app.api.password_reset import router as password_reset_router  # noqa: E402
from app.api.sync import router as sync_router  # noqa: E402

app = FastAPI(title="AgriSense API", version="0.1.0")


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "agrisense-api"}


app.include_router(auth_router)  # router already has prefix="/auth"
app.include_router(users_router)
app.include_router(farms_router)
app.include_router(fields_router)
app.include_router(seasons_router)
app.include_router(activities_router)

app.include_router(dairy_router)
app.include_router(inventory_router)
app.include_router(password_reset_router)
app.include_router(sync_router)

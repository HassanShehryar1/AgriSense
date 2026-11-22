from fastapi import FastAPI

from app.api.users import router as users_router

app = FastAPI(title="AgriSense API")
app.include_router(users_router)

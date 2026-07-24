from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database.db import Base, engine
from routes.home import router as home_router


# Import models
from models.document import Document
from models.complaint import Complaint


app = FastAPI(
    title="AIVOA Assignment API",
    version="1.0.0"
)


# Create tables
Base.metadata.create_all(bind=engine)


# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",

        "http://localhost:5174",
        "http://127.0.0.1:5174",

        "http://localhost:5175",
        "http://127.0.0.1:5175",

        "http://localhost:5176",
        "http://127.0.0.1:5176",
    ],
    allow_credentials=True,
    allow_methods=[
        "GET",
        "POST",
        "PUT",
        "DELETE",
        "OPTIONS"
    ],
    allow_headers=["*"],
)


# Routes
app.include_router(home_router)


@app.get("/")
def home():
    return {
        "message": "AIVOA Backend Running 🚀"
    }
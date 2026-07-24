import os
import shutil

from fastapi import UploadFile
from sqlalchemy.orm import Session

from models.document import Document

from services.pdf_service import extract_text_from_pdf
from services.groq_service import summarize_text


UPLOAD_FOLDER = "uploads"


def save_document(file: UploadFile, db: Session):

    os.makedirs(UPLOAD_FOLDER, exist_ok=True)

    file_path = os.path.join(UPLOAD_FOLDER, file.filename)

    # Save uploaded PDF
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)


    document = Document(
        filename=file.filename,
        filepath=file_path,
    )

    db.add(document)
    db.commit()
    db.refresh(document)


    # ==========================
    # Extract PDF text (OCR/Text)
    # ==========================
    text = extract_text_from_pdf(file_path)


    # ==========================
    # AI extraction
    # ==========================
    complaint_data = summarize_text(text)


    # ==========================
    # Save summary
    # ==========================
    document.summary = str(complaint_data)

    db.commit()
    db.refresh(document)



    print("=" * 50)
    print("EXTRACTED TEXT")
    print("=" * 50)
    print(text)


    print("=" * 50)
    print("AI EXTRACTED DATA")
    print("=" * 50)
    print(complaint_data)
    print("=" * 50)



    # ==========================
    # Send data to frontend
    # ==========================
    return {

        "id": document.id,

        "filename": document.filename,

        "summary": complaint_data.get(
            "description",
            ""
        ),

        "source": complaint_data.get(
            "source",
            ""
        ),

        "customer": complaint_data.get(
            "customer",
            ""
        ),

        "product": complaint_data.get(
            "product",
            ""
        ),

        "batch": complaint_data.get(
            "batch",
            ""
        ),

        "quantity": complaint_data.get(
            "quantity",
            ""
        ),

        "description": complaint_data.get(
            "description",
            ""
        ),

        "severity": complaint_data.get(
            "severity",
            ""
        )
    }
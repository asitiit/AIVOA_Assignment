from typing import Optional
import re
from fastapi import APIRouter, Depends, File, UploadFile, Form, HTTPException
from sqlalchemy.orm import Session

from database.db import get_db
from models.document import Document
from schemas.document import DocumentResponse
from services.document_service import save_document

from models.complaint import Complaint
from schemas.complaint import ComplaintCreate

router = APIRouter()


@router.get("/")
def home():
    return {"message": "AIVOA Backend Running 🚀"}


# =====================================
# ✅ Upload – Accepts file OR text (with intelligent parser)
# =====================================
@router.post("/upload")
def upload_complaint(
    file: Optional[UploadFile] = File(None),
    text: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    # Case 1: File upload
    if file:
        return save_document(file, db)

    # Case 2: Text paste with intelligent parsing
    if text and text.strip():
        complaint_text = text.strip()

        # --- Extract Customer Name (Smarter) ---
        customer = ""

        # Pattern 1: With explicit keywords
        customer_match = re.search(
            r"(?:customer\s+name\s*[:\-]?\s*|by\s+|from\s+)([a-zA-Z]+\s+[a-zA-Z]+)",
            complaint_text,
            re.I
        )

        if customer_match:
            customer = customer_match.group(1).title()

        else:
            # Pattern 2: Fallback – "X is complaining"
            customer_match = re.search(
                r"([a-zA-Z]+\s+[a-zA-Z]+)\s+is\s+complaining",
                complaint_text,
                re.I
            )

            if customer_match:
                customer = customer_match.group(1).title()

        # --- Extract Batch Number ---
        batch = ""
        batch_match = re.search(
            r"batch\s*(?:no|number)?\s*[:\-]?\s*([A-Za-z0-9]+)",
            complaint_text,
            re.I
        )
        if batch_match:
            batch = batch_match.group(1)

        # --- Extract Quantity (unit mandatory) ---
        quantity = ""
        qty_match = re.search(
            r"(\d+\s*(?:capsules|tablets|units|pieces))",
            complaint_text,
            re.I
        )
        if qty_match:
            quantity = qty_match.group(1)

        # --- Extract Product ---
        product = ""
        if "medicine" in complaint_text.lower():
            product = "Citizen Medicine"

        # --- Detect Severity ---
        severity = "Minor"
        if any(word in complaint_text.lower()
               for word in ["broken", "damaged", "defective", "leak"]):
            severity = "Major"

        # --- Detect Complaint Source ---
        source = "Manual Entry"
        text_lower = complaint_text.lower()

        if "email" in text_lower or "mail" in text_lower:
            source = "Email"
        elif "call" in text_lower or "phone" in text_lower or "telephonic" in text_lower:
            source = "Phone Call"
        elif "portal" in text_lower or "website" in text_lower or "online" in text_lower:
            source = "Customer Portal"
        elif "distributor" in text_lower:
            source = "Distributor"
        elif "hospital" in text_lower:
            source = "Hospital Complaint"

        return {
            "source": source,
            "customer": customer,
            "product": product,
            "batch": batch,
            "quantity": quantity,
            "description": complaint_text,
            "severity": severity
        }

    # No input provided
    raise HTTPException(
        status_code=400,
        detail="Please upload a file or enter complaint text."
    )


# =====================================
# Upload History
# =====================================
@router.get("/documents")
def get_documents(
    db: Session = Depends(get_db),
):
    documents = (
        db.query(Document)
        .order_by(Document.id.desc())
        .all()
    )

    return [
        {
            "id": doc.id,
            "filename": doc.filename,
            "summary": doc.summary,
            "upload_time": doc.upload_time,
        }
        for doc in documents
    ]


# =====================================
# Delete Document
# =====================================
@router.delete("/documents/{document_id}")
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
):
    document = (
        db.query(Document)
        .filter(Document.id == document_id)
        .first()
    )

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    db.delete(document)
    db.commit()

    return {
        "success": True,
        "message": "Document deleted successfully",
    }


# =====================================
# Delete Complaint
# =====================================
@router.delete("/complaints/{complaint_id}")
def delete_complaint(
    complaint_id: int,
    db: Session = Depends(get_db),
):
    complaint = (
        db.query(Complaint)
        .filter(Complaint.id == complaint_id)
        .first()
    )

    if complaint is None:
        raise HTTPException(
            status_code=404,
            detail="Complaint not found",
        )

    db.delete(complaint)
    db.commit()

    return {
        "success": True,
        "message": "Complaint deleted successfully",
    }


# =====================================
# Save Complaint
# =====================================
@router.post("/complaints")
def save_complaint(
    complaint: ComplaintCreate,
    db: Session = Depends(get_db),
):
    new_complaint = Complaint(
        source=complaint.source,
        customer=complaint.customer,
        product=complaint.product,
        batch=complaint.batch,
        quantity=complaint.quantity,
        description=complaint.description,
        severity=complaint.severity,
    )

    db.add(new_complaint)
    db.commit()
    db.refresh(new_complaint)

    return {
        "success": True,
        "message": "Complaint saved successfully",
        "id": new_complaint.id
    }


# =====================================
# Complaint History
# =====================================
@router.get("/complaints")
def get_complaints(
    db: Session = Depends(get_db),
):
    complaints = (
        db.query(Complaint)
        .order_by(Complaint.id.desc())
        .all()
    )

    return complaints


# =====================================
# Get Single Complaint
# =====================================
@router.get("/complaints/{complaint_id}")
def get_single_complaint(
    complaint_id: int,
    db: Session = Depends(get_db),
):
    complaint = (
        db.query(Complaint)
        .filter(Complaint.id == complaint_id)
        .first()
    )

    if complaint is None:
        raise HTTPException(
            status_code=404,
            detail="Complaint not found"
        )

    return complaint
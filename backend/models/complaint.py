from sqlalchemy import Column, Integer, String, Text, DateTime
from datetime import datetime

from database.db import Base


class Complaint(Base):

    __tablename__ = "complaints"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    source = Column(String(100))

    customer = Column(String(200))

    product = Column(String(200))

    batch = Column(String(100))

    quantity = Column(String(100))

    description = Column(Text)

    severity = Column(String(50))

    created_at = Column(
        DateTime,
        default=datetime.utcnow
    )
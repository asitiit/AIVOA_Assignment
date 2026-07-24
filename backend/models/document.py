from datetime import UTC, datetime

from sqlalchemy import Column, DateTime, Integer, String

from database.db import Base


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, nullable=False)
    filepath = Column(String, nullable=False)
    summary = Column(String, nullable=True)

    upload_time = Column(
        DateTime,
        default=lambda: datetime.now(UTC),
    )
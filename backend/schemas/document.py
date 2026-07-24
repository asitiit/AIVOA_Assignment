from pydantic import BaseModel


class DocumentResponse(BaseModel):

    id: int
    filename: str

    summary: str | None = None

    source: str | None = None
    customer: str | None = None
    product: str | None = None
    batch: str | None = None
    quantity: str | None = None
    description: str | None = None
    severity: str | None = None


    class Config:
        from_attributes = True
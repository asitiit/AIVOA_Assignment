from pydantic import BaseModel


class ComplaintCreate(BaseModel):

    source:str
    customer:str
    product:str
    batch:str
    quantity:str
    description:str
    severity:str



class ComplaintResponse(ComplaintCreate):

    id:int

    class Config:
        from_attributes=True
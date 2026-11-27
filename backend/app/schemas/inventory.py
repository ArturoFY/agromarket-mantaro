from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class InventoryLotCreateRequest(BaseModel):
    product_id: int
    harvest_date: date
    expiry_date: date | None = None
    initial_kg: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    storage_location: str = Field(..., min_length=3, max_length=160)


class InventoryAdjustmentRequest(BaseModel):
    movement_type: Literal["INGRESO", "MERMA", "AJUSTE"]
    quantity_kg: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    reason: str = Field(..., min_length=5, max_length=240)


class InventoryMovementOut(BaseModel):
    id: int
    lot_id: int
    lot_code: str
    product_name: str
    movement_type: str
    quantity_kg: Decimal
    reference_order_id: int | None
    reason: str
    performed_by_name: str
    created_at: datetime


class InventoryLotDetailOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    variety: str
    producer_id: int
    producer_name: str
    district_name: str
    lot_code: str
    harvest_date: date
    expiry_date: date | None
    initial_kg: Decimal
    available_kg: Decimal
    reserved_kg: Decimal
    sold_kg: Decimal
    merma_kg: Decimal
    storage_location: str
    status: str
    merma_rate_pct: Decimal
    created_at: datetime

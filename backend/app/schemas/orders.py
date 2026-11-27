from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class OrderItemCreate(BaseModel):
    lot_id: int
    quantity_kg: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)


class OrderCreateRequest(BaseModel):
    items: list[OrderItemCreate] = Field(..., min_length=1)
    destination_market_id: int | None = None
    delivery_address: str = Field(..., min_length=5, max_length=240)
    notes: str | None = Field(default=None, max_length=500)


class OrderStatusUpdateRequest(BaseModel):
    status: Literal["CONFIRMADO", "EN_PREPARACION", "EN_TRANSITO", "ENTREGADO", "CANCELADO"]
    reason: str | None = Field(default=None, max_length=240)


class OrderItemOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    lot_id: int
    lot_code: str
    quantity_kg: Decimal
    unit_price_pen: Decimal
    line_total_pen: Decimal


class OrderOut(BaseModel):
    id: int
    order_code: str
    buyer_id: int
    buyer_name: str
    producer_id: int
    producer_name: str
    destination_market_id: int | None
    destination_market_name: str | None
    delivery_address: str
    status: str
    subtotal_pen: Decimal
    estimated_logistics_pen: Decimal
    total_pen: Decimal
    total_kg: Decimal
    notes: str | None
    items: list[OrderItemOut]
    created_at: datetime
    updated_at: datetime

from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.entities import InventoryLot, InventoryMovement, Product, User
from app.schemas.inventory import (
    InventoryAdjustmentRequest,
    InventoryLotCreateRequest,
    InventoryLotDetailOut,
    InventoryMovementOut,
)
from app.services.audit_service import record_audit_event
from app.services.inventory_service import apply_manual_movement, create_inventory_lot

router = APIRouter(prefix="/inventory", tags=["Inventarios y Kardex (OE02)"])


def _serialize_lot(lot: InventoryLot) -> InventoryLotDetailOut:
    merma_rate = (
        (lot.merma_kg / lot.initial_kg * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if lot.initial_kg > 0
        else Decimal("0.00")
    )
    return InventoryLotDetailOut(
        id=lot.id,
        product_id=lot.product_id,
        product_name=lot.product.name,
        variety=lot.product.variety,
        producer_id=lot.product.producer_id,
        producer_name=lot.product.producer.full_name,
        district_name=lot.product.district.name,
        lot_code=lot.lot_code,
        harvest_date=lot.harvest_date,
        expiry_date=lot.expiry_date,
        initial_kg=lot.initial_kg,
        available_kg=lot.available_kg,
        reserved_kg=lot.reserved_kg,
        sold_kg=lot.sold_kg,
        merma_kg=lot.merma_kg,
        storage_location=lot.storage_location,
        status=lot.status,
        merma_rate_pct=merma_rate,
        created_at=lot.created_at,
    )


@router.get("/lots", response_model=list[InventoryLotDetailOut])
def list_inventory_lots(
    product_id: int | None = None,
    status_filter: str | None = None,
    mine_only: bool = False,
    current_user: User | None = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(InventoryLot)
        .join(Product)
        .options(
            joinedload(InventoryLot.product).joinedload(Product.producer),
            joinedload(InventoryLot.product).joinedload(Product.district),
        )
        .order_by(InventoryLot.created_at.desc())
    )
    if product_id is not None:
        stmt = stmt.where(InventoryLot.product_id == product_id)
    if status_filter:
        stmt = stmt.where(InventoryLot.status == status_filter)
    if mine_only and current_user and current_user.role == "PRODUCTOR":
        stmt = stmt.where(Product.producer_id == current_user.id)

    lots = db.scalars(stmt).unique().all()
    return [_serialize_lot(l) for l in lots]


@router.post("/lots", response_model=InventoryLotDetailOut, status_code=status.HTTP_201_CREATED)
def create_lot(
    payload: InventoryLotCreateRequest,
    current_user: User = Depends(require_roles("PRODUCTOR", "ADMIN")),
    db: Session = Depends(get_db),
):
    product = db.scalars(
        select(Product)
        .options(joinedload(Product.district), joinedload(Product.producer))
        .where(Product.id == payload.product_id)
    ).first()
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Producto agrícola no encontrado.")
    if current_user.role != "ADMIN" and product.producer_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No puede registrar lotes para un producto de otro productor.",
        )

    lot = create_inventory_lot(
        db,
        product=product,
        harvest_date=payload.harvest_date,
        expiry_date=payload.expiry_date,
        initial_kg=payload.initial_kg,
        storage_location=payload.storage_location.strip(),
        performed_by_id=current_user.id,
    )
    record_audit_event(
        db,
        action="INVENTORY_LOT_CREATED",
        entity_type="INVENTORY_LOT",
        entity_id=lot.id,
        user_id=current_user.id,
        detail={"lot_code": lot.lot_code, "initial_kg": str(lot.initial_kg)},
    )
    db.commit()

    loaded = db.scalars(
        select(InventoryLot)
        .options(
            joinedload(InventoryLot.product).joinedload(Product.producer),
            joinedload(InventoryLot.product).joinedload(Product.district),
        )
        .where(InventoryLot.id == lot.id)
    ).first()
    return _serialize_lot(loaded)


@router.post("/lots/{lot_id}/movements", response_model=InventoryLotDetailOut)
def record_lot_movement(
    lot_id: int,
    payload: InventoryAdjustmentRequest,
    current_user: User = Depends(require_roles("PRODUCTOR", "ADMIN")),
    db: Session = Depends(get_db),
):
    lot = db.scalars(
        select(InventoryLot)
        .options(
            joinedload(InventoryLot.product).joinedload(Product.producer),
            joinedload(InventoryLot.product).joinedload(Product.district),
        )
        .where(InventoryLot.id == lot_id)
    ).first()
    if lot is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lote de inventario no encontrado.")
    if current_user.role != "ADMIN" and lot.product.producer_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo el productor propietario o un administrador puede ajustar este lote.",
        )

    apply_manual_movement(
        db,
        lot=lot,
        movement_type=payload.movement_type,
        quantity_kg=payload.quantity_kg,
        reason=payload.reason.strip(),
        performed_by_id=current_user.id,
    )
    record_audit_event(
        db,
        action=f"INVENTORY_{payload.movement_type}",
        entity_type="INVENTORY_LOT",
        entity_id=lot.id,
        user_id=current_user.id,
        detail={"quantity_kg": str(payload.quantity_kg), "reason": payload.reason},
    )
    db.commit()
    db.refresh(lot)
    return _serialize_lot(lot)


@router.get("/movements", response_model=list[InventoryMovementOut])
def list_movements(
    lot_id: int | None = None,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(InventoryMovement)
        .options(
            joinedload(InventoryMovement.lot).joinedload(InventoryLot.product),
            joinedload(InventoryMovement.performed_by),
        )
        .order_by(InventoryMovement.created_at.desc())
        .limit(min(limit, 200))
    )
    if lot_id is not None:
        stmt = stmt.where(InventoryMovement.lot_id == lot_id)

    mvs = db.scalars(stmt).unique().all()
    if current_user.role == "PRODUCTOR":
        mvs = [m for m in mvs if m.lot.product.producer_id == current_user.id]

    return [
        InventoryMovementOut(
            id=m.id,
            lot_id=m.lot_id,
            lot_code=m.lot.lot_code,
            product_name=m.lot.product.name,
            movement_type=m.movement_type,
            quantity_kg=m.quantity_kg,
            reference_order_id=m.reference_order_id,
            reason=m.reason,
            performed_by_name=m.performed_by.full_name,
            created_at=m.created_at,
        )
        for m in mvs
    ]

# Modelo de Datos Relacional en 3FN y Optimización (CES02N2 · CG05N2)

## 1. Diagrama Entidad-Relación (ER)

```mermaid
erDiagram
    DISTRICTS ||--o{ USERS : reside_en
    DISTRICTS ||--o{ MARKETS : aloja
    DISTRICTS ||--o{ PRODUCTS : produce
    DISTRICTS ||--o{ ROUTE_DISTANCES : origen
    MARKETS ||--o{ ROUTE_DISTANCES : destino
    CROP_CATEGORIES ||--o{ PRODUCTS : clasifica
    CROP_CATEGORIES ||--o{ HISTORICAL_DEMAND : agrupa
    USERS ||--o{ PRODUCTS : publica
    PRODUCTS ||--o{ INVENTORY_LOTS : divide_en_lotes
    INVENTORY_LOTS ||--o{ INVENTORY_MOVEMENTS : registra_kardex
    USERS ||--o{ ORDERS : compra_o_vende
    MARKETS ||--o{ ORDERS : mercado_destino
    ORDERS ||--|{ ORDER_ITEMS : detalla
    INVENTORY_LOTS ||--o{ ORDER_ITEMS : reserva_desde
    DISTRICTS ||--o{ LOGISTICS_SIMULATIONS : origen_sim
    MARKETS ||--o{ LOGISTICS_SIMULATIONS : destino_sim
    USERS ||--o{ AUDIT_LOGS : ejecuta
```

---

## 2. Justificación de Normalización hasta Tercera Forma Normal (3FN)

1. **1FN (Atomicidad):** Todos los atributos almacenan valores atómicos (por ejemplo, `price_per_kg_pen`, `available_kg`, `year`, `month`). Las líneas de pedido se separan en `order_items` y los lotes físicos en `inventory_lots` para evitar grupos repetitivos.
2. **2FN (Sin dependencias parciales):** Toda entidad usa clave primaria subrogada (`id`) con restricciones `UNIQUE` de negocio (`uq_district_name_province`, `uq_route_origin_dest`, `uq_hist_crop_period`), garantizando que cada atributo no clave dependa íntegramente de la clave.
3. **3FN (Sin dependencias transitivas):**
   - Los datos geográficos (`province`, `department`, `altitude_masl`) viven únicamente en `districts` y no se duplican en `products`, `users` ni `markets`.
   - Las tarifas de plaza (`commission_pct`, `unloading_fee_per_kg`) residen en `markets` y no en `orders` ni `route_distances`.
   - Los parámetros de categoría (`default_merma_pct`, `storage_days_typical`) residen en `crop_categories` y no en cada fila de `products`.
   - Las columnas snapshot financieras en `orders` (`unit_price_pen`, `subtotal_pen`, `estimated_logistics_pen`) son **intencionalmente inmutables** para preservar el valor histórico contable del pedido aunque el productor actualice el precio futuro del catálogo.

---

## 3. Restricciones de Integridad y Estrategia de Índices

### Restricciones `CHECK` a nivel motor relacional (`entities.py`)
- `users`: `role IN ('PRODUCTOR', 'COMPRADOR', 'ADMIN')`
- `products`: `price_per_kg_pen > 0`, `production_cost_per_kg_pen >= 0`, `min_order_kg > 0`, `quality_grade IN ('EXTRA', 'PRIMERA', 'SEGUNDA', 'ORGANICA')`
- `inventory_lots`: `initial_kg > 0`, `available_kg >= 0`, `reserved_kg >= 0`, `sold_kg >= 0`, `merma_kg >= 0`, `status IN ('DISPONIBLE', 'AGOTADO', 'VENCIDO', 'PAUSADO')`
- `inventory_movements`: `quantity_kg > 0`, `movement_type IN ('INGRESO', 'RESERVA', 'VENTA', 'LIBERACION', 'MERMA', 'AJUSTE')`
- `orders`: `total_kg > 0`, `total_pen >= 0`, `status IN ('PENDIENTE', 'CONFIRMADO', 'EN_PREPARACION', 'EN_TRANSITO', 'ENTREGADO', 'CANCELADO')`
- `historical_demand`: `month BETWEEN 1 AND 12`, `demand_kg >= 0`

### Índices compuestos para consultas de alta frecuencia
| Tabla | Índice | Consulta optimizada |
|---|---|---|
| `products` | `ix_products_filter (is_active, category_id, district_id)` | Filtrado del catálogo OE01 por categoría y distrito del Mantaro |
| `products` | `ix_products_producer (producer_id, is_active)` | Listado de oferta propia del productor |
| `inventory_lots` | `ix_lots_product_status (product_id, status)` | Disponibilidad activa por producto |
| `inventory_movements` | `ix_movements_lot_created (lot_id, created_at)` | Kardex cronológico por lote |
| `orders` | `ix_orders_buyer_status (buyer_id, status)` / `ix_orders_producer_status (producer_id, status)` | Tablero operativo de pedidos por actor |
| `historical_demand` | `ix_hist_crop_time (crop_name, year, month)` | Extracción ordenada de series temporales OE04 |
| `audit_logs` | `ix_audit_entity_created (entity_type, created_at)` | Auditoría de seguridad y trazabilidad |

---

## 4. Optimización de Consultas ORM
- Todas las consultas de listado (`products`, `orders`, `inventory_lots`, `analytics/overview`) utilizan **`joinedload()`** de SQLAlchemy 2.0 para evitar el antipatrón de consultas $N+1$.
- Se emplean migraciones versionables mediante **Alembic** (`backend/alembic/`).
- Toda agregación monetaria y de masa se realiza con tipos exactos `NUMERIC(10,2)` / `NUMERIC(12,2)` en PostgreSQL.

"""
Semilla técnica de referencia para AgroMarket Mantaro (Valle del Mantaro, Junín, Perú).

NOTA DE INTEGRIDAD ACADÉMICA (CG02N2):
- Los distritos, altitudes aproximadas, mercados y corredores viales corresponden a la geografía real del Valle del Mantaro.
- Los perfiles de usuarios de demostración, lotes iniciales y la serie histórica mensual son datos de demostración
  para validar funcionalmente el prototipo (OE01–OE05). NO representan entrevistas ni resultados de trabajo de campo.
"""

from datetime import date, timedelta
from decimal import Decimal
import math

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.core.time_utils import now_lima
from app.models.entities import (
    CropCategory,
    District,
    HistoricalDemand,
    InventoryLot,
    InventoryMovement,
    Market,
    Order,
    OrderItem,
    Product,
    RouteDistance,
    User,
)
from app.services.audit_service import record_audit_event


def seed_database_if_empty(db: Session) -> None:
    """Carga datos de referencia geográfica y escenario de demostración si la BD está vacía."""
    existing = db.scalar(select(District.id).limit(1))
    if existing is not None:
        return

    # 1. Distritos reales del Valle del Mantaro + destinos comerciales interregionales
    districts_data = [
        ("Huancayo", "Huancayo", "Junín", 3259, True, Decimal("-12.065130"), Decimal("-75.204860")),
        ("Chupaca", "Chupaca", "Junín", 3263, True, Decimal("-12.061670"), Decimal("-75.287780")),
        ("Concepción", "Concepción", "Junín", 3283, True, Decimal("-11.918330"), Decimal("-75.312780")),
        ("Jauja", "Jauja", "Junín", 3373, True, Decimal("-11.775830"), Decimal("-75.496670")),
        ("Sicaya", "Huancayo", "Junín", 3282, True, Decimal("-12.011940"), Decimal("-75.276110")),
        ("Sapallanga", "Huancayo", "Junín", 3285, True, Decimal("-12.142220"), Decimal("-75.158610")),
        ("Matahuasi", "Concepción", "Junín", 3262, True, Decimal("-11.889170"), Decimal("-75.344720")),
        ("Ahuac", "Chupaca", "Junín", 3315, True, Decimal("-12.083610"), Decimal("-75.324720")),
        ("Tarma", "Tarma", "Junín", 3053, False, Decimal("-11.418890"), Decimal("-75.689720")),
        ("Santa Anita", "Lima", "Lima", 195, False, Decimal("-12.043610"), Decimal("-76.970830")),
    ]
    districts: dict[str, District] = {}
    for name, prov, dept, alt, prod_zone, lat, lng in districts_data:
        d = District(
            name=name,
            province=prov,
            department=dept,
            altitude_masl=alt,
            is_producing_zone=prod_zone,
            latitude=lat,
            longitude=lng,
        )
        db.add(d)
        districts[name] = d
    db.flush()

    # 2. Mercados destino comerciales
    markets_data = [
        (
            "Mercado Mayorista de Huancayo (Ex-Maltería)",
            "MAYORISTA",
            "Huancayo",
            Decimal("2.00"),
            Decimal("0.0400"),
            "Principal centro de comercialización mayorista del Valle del Mantaro.",
        ),
        (
            "Mercado Modelo de Chupaca",
            "LOCAL",
            "Chupaca",
            Decimal("1.50"),
            Decimal("0.0300"),
            "Plaza ferial y comercial de hortalizas y tubérculos en la margen derecha.",
        ),
        (
            "Centro de Acopio Agrícola de Concepción",
            "ACOPIO",
            "Concepción",
            Decimal("1.20"),
            Decimal("0.0250"),
            "Acopio para alcachofa, maíz choclo y granos andinos del valle central.",
        ),
        (
            "Mercado Mayorista de Jauja",
            "LOCAL",
            "Jauja",
            Decimal("1.50"),
            Decimal("0.0300"),
            "Abastecimiento provincial y enlace hacia Tarma y Selva Central.",
        ),
        (
            "Mercado Mayorista de Tarma",
            "REGIONAL",
            "Tarma",
            Decimal("2.20"),
            Decimal("0.0450"),
            "Corredor regional hacia Chanchamayo y Satipo.",
        ),
        (
            "Gran Mercado Mayorista de Lima (Santa Anita)",
            "MAYORISTA",
            "Santa Anita",
            Decimal("3.50"),
            Decimal("0.0600"),
            "Principal plaza mayorista nacional vía Carretera Central (cruce Ticlio).",
        ),
    ]
    markets: dict[str, Market] = {}
    for name, mtype, dist_name, comm, unload, notes in markets_data:
        m = Market(
            name=name,
            market_type=mtype,
            district_id=districts[dist_name].id,
            commission_pct=comm,
            unloading_fee_per_kg=unload,
            notes=notes,
        )
        db.add(m)
        markets[name] = m
    db.flush()

    # 3. Matriz de distancias viales aproximadas (km, horas, peaje PEN ida, factor dificultad vial andina)
    # Coordenadas y distancias realistas por Carretera Central / Margen Derecha e Izquierda del río Mantaro
    m_hyo = markets["Mercado Mayorista de Huancayo (Ex-Maltería)"].id
    m_chu = markets["Mercado Modelo de Chupaca"].id
    m_con = markets["Centro de Acopio Agrícola de Concepción"].id
    m_jau = markets["Mercado Mayorista de Jauja"].id
    m_tar = markets["Mercado Mayorista de Tarma"].id
    m_lim = markets["Gran Mercado Mayorista de Lima (Santa Anita)"].id

    routes_matrix: dict[str, list[tuple[int, float, float, float, float]]] = {
        "Huancayo": [
            (m_hyo, 5.5, 0.25, 0.00, 1.00),
            (m_chu, 11.0, 0.35, 0.00, 1.02),
            (m_con, 22.0, 0.50, 0.00, 1.03),
            (m_jau, 46.0, 1.00, 0.00, 1.05),
            (m_tar, 108.0, 2.40, 11.40, 1.15),
            (m_lim, 305.0, 7.50, 34.20, 1.25),
        ],
        "Chupaca": [
            (m_hyo, 11.5, 0.35, 0.00, 1.02),
            (m_chu, 3.0, 0.15, 0.00, 1.00),
            (m_con, 24.0, 0.55, 0.00, 1.04),
            (m_jau, 45.0, 1.00, 0.00, 1.05),
            (m_tar, 106.0, 2.35, 11.40, 1.15),
            (m_lim, 302.0, 7.40, 34.20, 1.25),
        ],
        "Concepción": [
            (m_hyo, 22.5, 0.50, 0.00, 1.03),
            (m_chu, 24.0, 0.55, 0.00, 1.04),
            (m_con, 3.5, 0.15, 0.00, 1.00),
            (m_jau, 24.0, 0.55, 0.00, 1.03),
            (m_tar, 86.0, 1.95, 11.40, 1.14),
            (m_lim, 283.0, 7.00, 34.20, 1.24),
        ],
        "Jauja": [
            (m_hyo, 46.0, 1.00, 0.00, 1.04),
            (m_chu, 45.0, 1.00, 0.00, 1.05),
            (m_con, 24.0, 0.55, 0.00, 1.03),
            (m_jau, 3.0, 0.15, 0.00, 1.00),
            (m_tar, 62.0, 1.45, 11.40, 1.12),
            (m_lim, 260.0, 6.40, 34.20, 1.23),
        ],
        "Sicaya": [
            (m_hyo, 12.0, 0.35, 0.00, 1.02),
            (m_chu, 9.0, 0.28, 0.00, 1.02),
            (m_con, 16.0, 0.40, 0.00, 1.03),
            (m_jau, 38.0, 0.85, 0.00, 1.04),
            (m_tar, 98.0, 2.20, 11.40, 1.15),
            (m_lim, 294.0, 7.20, 34.20, 1.25),
        ],
        "Sapallanga": [
            (m_hyo, 10.5, 0.35, 0.00, 1.03),
            (m_chu, 19.0, 0.50, 0.00, 1.04),
            (m_con, 31.0, 0.70, 0.00, 1.05),
            (m_jau, 55.0, 1.20, 0.00, 1.06),
            (m_tar, 118.0, 2.60, 11.40, 1.16),
            (m_lim, 315.0, 7.80, 34.20, 1.26),
        ],
        "Matahuasi": [
            (m_hyo, 27.0, 0.60, 0.00, 1.03),
            (m_chu, 28.0, 0.65, 0.00, 1.04),
            (m_con, 6.0, 0.20, 0.00, 1.01),
            (m_jau, 19.0, 0.45, 0.00, 1.03),
            (m_tar, 80.0, 1.80, 11.40, 1.13),
            (m_lim, 278.0, 6.85, 34.20, 1.24),
        ],
        "Ahuac": [
            (m_hyo, 18.0, 0.48, 0.00, 1.06),
            (m_chu, 8.5, 0.28, 0.00, 1.05),
            (m_con, 29.0, 0.68, 0.00, 1.06),
            (m_jau, 51.0, 1.15, 0.00, 1.07),
            (m_tar, 112.0, 2.50, 11.40, 1.16),
            (m_lim, 309.0, 7.60, 34.20, 1.26),
        ],
    }

    for dist_name, rows in routes_matrix.items():
        orig_id = districts[dist_name].id
        for market_id, km, hrs, toll, diff in rows:
            db.add(
                RouteDistance(
                    origin_district_id=orig_id,
                    destination_market_id=market_id,
                    distance_km=Decimal(str(km)),
                    estimated_hours=Decimal(str(hrs)),
                    toll_cost_pen=Decimal(str(toll)),
                    road_difficulty_factor=Decimal(str(diff)),
                )
            )

    # 4. Categorías agrícolas
    categories_data = [
        ("tuberculos", "Tubérculos y Raíces", Decimal("3.00"), 30),
        ("cereales-andinos", "Cereales y Maíz", Decimal("2.50"), 20),
        ("hortalizas", "Hortalizas Frescas", Decimal("5.50"), 10),
        ("leguminosas", "Leguminosas Verdes", Decimal("4.50"), 8),
        ("granos-andinos", "Granos Andinos", Decimal("1.50"), 120),
    ]
    categories: dict[str, CropCategory] = {}
    for slug, name, merma, days in categories_data:
        c = CropCategory(slug=slug, name=name, default_merma_pct=merma, storage_days_typical=days)
        db.add(c)
        categories[slug] = c
    db.flush()

    # 5. Usuarios de demostración (cuentas de prueba QA / evaluación Track 2)
    now = now_lima()
    prod_1 = User(
        full_name="Mateo Quispe Huamán (Demo Productor)",
        email="productor@agromarket.pe",
        password_hash=hash_password("Mantaro2026!"),
        role="PRODUCTOR",
        phone="+51 964 210 340",
        organization_name="Asociación Agraria Valle Verde — Concepción",
        district_id=districts["Concepción"].id,
        privacy_consent_accepted=True,
        privacy_consent_at=now,
    )
    prod_2 = User(
        full_name="Rosaura Cerrón Taipe (Demo Productora)",
        email="productora.chupaca@agromarket.pe",
        password_hash=hash_password("Mantaro2026!"),
        role="PRODUCTOR",
        phone="+51 964 512 890",
        organization_name="Cooperativa Hortícola de Chupaca",
        district_id=districts["Chupaca"].id,
        privacy_consent_accepted=True,
        privacy_consent_at=now,
    )
    buyer_1 = User(
        full_name="Carlos Mendoza Paredes (Demo Comprador)",
        email="comprador@agromarket.pe",
        password_hash=hash_password("Mantaro2026!"),
        role="COMPRADOR",
        phone="+51 954 880 120",
        organization_name="Comercializadora Andina Mayorista SAC",
        district_id=districts["Huancayo"].id,
        privacy_consent_accepted=True,
        privacy_consent_at=now,
    )
    admin_1 = User(
        full_name="Administración AgroMarket Mantaro",
        email="admin@agromarket.pe",
        password_hash=hash_password("AdminMantaro2026!"),
        role="ADMIN",
        phone="+51 964 000 100",
        organization_name="Equipo Agroconecta Mantaro — Track 2",
        district_id=districts["Huancayo"].id,
        privacy_consent_accepted=True,
        privacy_consent_at=now,
    )
    db.add_all([prod_1, prod_2, buyer_1, admin_1])
    db.flush()

    # 6. Catálogo de productos emblemáticos del Valle del Mantaro
    today = now.date()
    products_spec = [
        (
            prod_1,
            "tuberculos",
            "Sapallanga",
            "Papa Nativa Huayro",
            "Huayro Rojo",
            "ORGANICA",
            Decimal("2.80"),
            Decimal("1.45"),
            Decimal("50.00"),
            "Papa nativa seleccionada de altura (>3,350 m s. n. m.), pulpa harinosa ideal para gastronomía y supermercados. Empacada en sacos de 50 kg.",
            "/images/papa-nativa.jpg",
            Decimal("3200.00"),
            "Almacén Comunal Sapallanga — Nave A",
            25,
        ),
        (
            prod_1,
            "cereales-andinos",
            "Matahuasi",
            "Maíz Choclo del Mantaro",
            "Blanco Gigante / Pardo",
            "EXTRA",
            Decimal("2.40"),
            Decimal("1.20"),
            Decimal("80.00"),
            "Choclo fresco de grano grande y tierno cosechado al amanecer en Matahuasi. Alta demanda en Huancayo y Lima Mayorista.",
            "/images/choclo-mantaro.jpg",
            Decimal("4500.00"),
            "Centro de Acopio Matahuasi — Zona Fría",
            7,
        ),
        (
            prod_1,
            "hortalizas",
            "Concepción",
            "Alcachofa Verde sin Espinas",
            "Imperial Star",
            "PRIMERA",
            Decimal("3.60"),
            Decimal("1.95"),
            Decimal("40.00"),
            "Alcachofa fresca de calibre uniforme cultivada bajo riego tecnificado en Concepción. Apta para agroindustria y mercado fresco.",
            "/images/alcachofa-junin.jpg",
            Decimal("2100.00"),
            "Planta de Selección Concepción",
            10,
        ),
        (
            prod_2,
            "granos-andinos",
            "Jauja",
            "Quinua Blanca Lavada",
            "Blanca de Junín",
            "ORGANICA",
            Decimal("7.80"),
            Decimal("4.60"),
            Decimal("25.00"),
            "Quinua orgánica desaponificada y clasificada por tamaño en Jauja. Humedad controlada (<12%) lista para empaque mayorista.",
            "/images/quinua-blanca.jpg",
            Decimal("1400.00"),
            "Silo Seco Cooperativa Jauja",
            120,
        ),
        (
            prod_2,
            "leguminosas",
            "Sicaya",
            "Arveja Verde en Vaina",
            "Usui / Criolla",
            "PRIMERA",
            Decimal("3.20"),
            Decimal("1.70"),
            Decimal("30.00"),
            "Arveja verde recién cosechada en Sicaya, vaina llena y tierna con bajo porcentaje de descarte. Despacho en mallas ventiladas.",
            "/images/arveja-verde.jpg",
            Decimal("1850.00"),
            "Acopio Sicaya — Puesto 04",
            6,
        ),
        (
            prod_2,
            "hortalizas",
            "Chupaca",
            "Zanahoria Fresca de Chupaca",
            "Chantenay Royal",
            "PRIMERA",
            Decimal("1.55"),
            Decimal("0.78"),
            Decimal("100.00"),
            "Zanahoria lavada, firme y de color intenso producida en la margen derecha de Chupaca. Presentación en sacos de 50 kg.",
            "/images/zanahoria-chupaca.jpg",
            Decimal("5200.00"),
            "Lavadero Agrícola Chupaca — Módulo 2",
            14,
        ),
    ]

    created_products: list[Product] = []
    created_lots: list[InventoryLot] = []

    for idx, (
        producer,
        cat_slug,
        dist_name,
        name,
        variety,
        grade,
        price,
        prod_cost,
        min_kg,
        desc,
        img,
        lot_kg,
        storage,
        shelf_days,
    ) in enumerate(products_spec, start=1):
        p = Product(
            producer_id=producer.id,
            category_id=categories[cat_slug].id,
            district_id=districts[dist_name].id,
            name=name,
            variety=variety,
            quality_grade=grade,
            price_per_kg_pen=price,
            production_cost_per_kg_pen=prod_cost,
            min_order_kg=min_kg,
            description=desc,
            image_url=img,
            is_active=True,
        )
        db.add(p)
        db.flush()
        created_products.append(p)

        harvest_dt = today - timedelta(days=idx % 3 + 1)
        lot = InventoryLot(
            product_id=p.id,
            lot_code=f"LOT-{dist_name[:3].upper()}-{today.year}-00{idx}",
            harvest_date=harvest_dt,
            expiry_date=harvest_dt + timedelta(days=shelf_days),
            initial_kg=lot_kg,
            available_kg=lot_kg,
            reserved_kg=Decimal("0.00"),
            sold_kg=Decimal("0.00"),
            merma_kg=Decimal("0.00"),
            storage_location=storage,
            status="DISPONIBLE",
        )
        db.add(lot)
        db.flush()
        created_lots.append(lot)

        db.add(
            InventoryMovement(
                lot_id=lot.id,
                movement_type="INGRESO",
                quantity_kg=lot_kg,
                reason=f"Ingreso inicial de lote de demostración en {storage}",
                performed_by_id=producer.id,
            )
        )

    # Registrar un pequeño historial realista de merma y pedidos de demostración para poblar KPIs
    # Merma en Zanahoria (85 kg) y Choclo (60 kg)
    created_lots[1].available_kg -= Decimal("60.00")
    created_lots[1].merma_kg += Decimal("60.00")
    db.add(
        InventoryMovement(
            lot_id=created_lots[1].id,
            movement_type="MERMA",
            quantity_kg=Decimal("60.00"),
            reason="Descarte por clasificación de calibre en acopio (demo)",
            performed_by_id=prod_1.id,
        )
    )
    created_lots[5].available_kg -= Decimal("85.00")
    created_lots[5].merma_kg += Decimal("85.00")
    db.add(
        InventoryMovement(
            lot_id=created_lots[5].id,
            movement_type="MERMA",
            quantity_kg=Decimal("85.00"),
            reason="Merma por rotura en lavado poscosecha (demo)",
            performed_by_id=prod_2.id,
        )
    )

    # Pedido 1: ENTREGADO (Papa Nativa Huayro — 400 kg)
    order1 = Order(
        order_code=f"PED-{today.year}-0001",
        buyer_id=buyer_1.id,
        producer_id=prod_1.id,
        destination_market_id=m_hyo,
        delivery_address="Mercado Mayorista de Huancayo — Puesto B-18",
        status="ENTREGADO",
        subtotal_pen=Decimal("1120.00"),
        estimated_logistics_pen=Decimal("148.50"),
        total_pen=Decimal("1268.50"),
        total_kg=Decimal("400.00"),
        notes="Entrega conforme en sacos de 50 kg (datos de demostración).",
    )
    db.add(order1)
    db.flush()
    db.add(
        OrderItem(
            order_id=order1.id,
            product_id=created_products[0].id,
            lot_id=created_lots[0].id,
            quantity_kg=Decimal("400.00"),
            unit_price_pen=Decimal("2.80"),
            line_total_pen=Decimal("1120.00"),
        )
    )
    created_lots[0].available_kg -= Decimal("400.00")
    created_lots[0].sold_kg += Decimal("400.00")
    db.add(
        InventoryMovement(
            lot_id=created_lots[0].id,
            movement_type="VENTA",
            quantity_kg=Decimal("400.00"),
            reference_order_id=order1.id,
            reason=f"Despacho entregado del pedido {order1.order_code}",
            performed_by_id=prod_1.id,
        )
    )

    # Pedido 2: EN_TRANSITO (Zanahoria de Chupaca — 600 kg)
    order2 = Order(
        order_code=f"PED-{today.year}-0002",
        buyer_id=buyer_1.id,
        producer_id=prod_2.id,
        destination_market_id=m_hyo,
        delivery_address="Mercado Mayorista de Huancayo — Pabellón Hortalizas",
        status="EN_TRANSITO",
        subtotal_pen=Decimal("930.00"),
        estimated_logistics_pen=Decimal("174.20"),
        total_pen=Decimal("1104.20"),
        total_kg=Decimal("600.00"),
        notes="Transporte en camión furgón desde Chupaca (datos de demostración).",
    )
    db.add(order2)
    db.flush()
    db.add(
        OrderItem(
            order_id=order2.id,
            product_id=created_products[5].id,
            lot_id=created_lots[5].id,
            quantity_kg=Decimal("600.00"),
            unit_price_pen=Decimal("1.55"),
            line_total_pen=Decimal("930.00"),
        )
    )
    created_lots[5].available_kg -= Decimal("600.00")
    created_lots[5].reserved_kg += Decimal("600.00")
    db.add(
        InventoryMovement(
            lot_id=created_lots[5].id,
            movement_type="RESERVA",
            quantity_kg=Decimal("600.00"),
            reference_order_id=order2.id,
            reason=f"Reserva por pedido en tránsito {order2.order_code}",
            performed_by_id=buyer_1.id,
        )
    )

    # 7. Series históricas mensuales de referencia técnica (24 meses) para validar OE04
    # Se modela estacionalidad agrícola conocida de la sierra central (campaña grande marzo-junio)
    crops_series_cfg = [
        ("Papa Nativa Huayro", "tuberculos", 14500.0, 210.0, 2.75, [0.85, 0.90, 1.15, 1.32, 1.38, 1.25, 1.05, 0.92, 0.84, 0.80, 0.76, 0.78]),
        ("Maíz Choclo del Mantaro", "cereales-andinos", 11800.0, 165.0, 2.35, [0.95, 1.18, 1.35, 1.30, 1.12, 0.92, 0.80, 0.74, 0.78, 0.86, 0.96, 1.04]),
        ("Alcachofa Verde", "hortalizas", 7400.0, 130.0, 3.50, [0.88, 0.92, 1.04, 1.16, 1.22, 1.18, 1.08, 0.98, 0.94, 0.90, 0.85, 0.85]),
        ("Zanahoria de Chupaca", "hortalizas", 16200.0, 180.0, 1.50, [0.96, 0.98, 1.05, 1.08, 1.10, 1.06, 1.02, 0.97, 0.94, 0.92, 0.95, 0.97]),
        ("Quinua Blanca", "granos-andinos", 4200.0, 95.0, 7.60, [0.84, 0.82, 0.90, 1.08, 1.28, 1.34, 1.20, 1.04, 0.92, 0.88, 0.85, 0.85]),
        ("Arveja Verde", "leguminosas", 6800.0, 110.0, 3.15, [0.90, 1.02, 1.20, 1.26, 1.18, 1.05, 0.92, 0.86, 0.85, 0.90, 0.93, 0.93]),
    ]

    # Generar 24 meses exactos cerrando en el mes anterior al actual
    end_year = today.year
    end_month = today.month - 1
    if end_month == 0:
        end_month = 12
        end_year -= 1

    start_total = (end_year * 12 + (end_month - 1)) - 23
    ref_label = (
        "Dataset técnico de referencia para validación de modelos OE04 (sustituir o complementar con registros oficiales SIEA/MIDAGRI y campo)"
    )

    for crop_name, cat_slug, base_kg, monthly_growth, base_price, season_factors in crops_series_cfg:
        cat_id = categories[cat_slug].id
        for t in range(24):
            ym = start_total + t
            yr = ym // 12
            mo = (ym % 12) + 1
            # Pequeña variación determinista acotada (±2.5%) para simular ruido realista sin aleatoriedad no reproducible
            noise = 1.0 + 0.024 * math.sin((t + 1) * 1.7 + len(crop_name))
            demand = round((base_kg + monthly_growth * t) * season_factors[mo - 1] * noise, 2)
            # Precio inversamente correlacionado de forma suave con alta oferta estacional
            price_mod = round(base_price * (1.0 + (1.0 - season_factors[mo - 1]) * 0.35), 2)
            db.add(
                HistoricalDemand(
                    crop_name=crop_name,
                    category_id=cat_id,
                    district_name="Valle del Mantaro",
                    year=yr,
                    month=mo,
                    demand_kg=Decimal(f"{demand:.2f}"),
                    avg_price_pen_kg=Decimal(f"{price_mod:.2f}"),
                    data_source_label=ref_label,
                    is_reference_dataset=True,
                )
            )

    record_audit_event(
        db,
        action="SYSTEM_SEED_INITIALIZED",
        entity_type="SYSTEM",
        user_id=admin_1.id,
        detail={
            "districts": len(districts),
            "markets": len(markets),
            "products": len(created_products),
            "note": "Semilla inicial técnica de demostración creada correctamente",
        },
    )
    db.commit()

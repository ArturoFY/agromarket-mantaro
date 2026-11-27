# Arquitectura del Sistema, Diagramas UML y ADRs (CG03N2 · CES01N2)

## 1. Arquitectura de Software (Monolito Modular en Capas)

AgroMarket Mantaro adopta una arquitectura de **Monolito Modular** sobre contenedores Docker, separando claramente presentación (React SPA + Nginx), lógica de negocio y modelos cuantitativos (FastAPI en Python 3.12) y persistencia relacional ACID (PostgreSQL 16).

```mermaid
flowchart LR
    U["Productores / Compradores / Admin\n(Móvil y Escritorio)"] -->|HTTPS 443| C["Caddy Reverse Proxy\n(TLS Let's Encrypt)"]
    C -->|HTTP 80| N["Nginx Frontend\n(React SPA + Gzip)"]
    N -->|"/api/v1/*"| B["FastAPI Monolito Modular\n(Uvicorn Workers)"]

    subgraph Backend["Módulos de Dominio"]
        M1["OE01: Auth & Catálogo"]
        M2["OE02: Inventarios ACID & Pedidos"]
        M3["OE03: Motor Matemático Logístico"]
        M4["OE04: Analítica & Demanda"]
    end

    B --> Backend
    Backend -->|SQLAlchemy 2.0 / psycopg3| DB[("PostgreSQL 16\nEsquema 3FN + Índices")]
```

---

## 2. Registro de Decisiones de Arquitectura (ADRs)

| ADR | Decisión | Alternativas descartadas | Justificación técnica |
|---|---|---|---|
| **ADR-001** | **Monolito Modular** en lugar de microservicios | Microservicios independientes con colas Kafka/RabbitMQ | Mantiene transacciones ACID simples entre inventarios y pedidos, reduce latencia interna y se ajusta a un VPS universitario (2 vCPU / 4 GB RAM). |
| **ADR-002** | **Python 3.12 + FastAPI** para el backend | Node.js/Express, PHP/Laravel | Tipado estricto con Pydantic v2, OpenAPI automático y ecosistema nativo para aritmética `Decimal` y modelos estadísticos/matemáticos (OE03 y OE04). |
| **ADR-003** | **PostgreSQL 16** (producción) + SQLite en memoria (tests unitarios) | MongoDB (NoSQL) | Los inventarios por lote, Kardex y pedidos exigen integridad referencial estricta, restricciones `CHECK` y consistencia transaccional ACID. |
| **ADR-004** | **React + TypeScript + Vanilla CSS** con SVG nativo | Frameworks CSS pesados + librerías de gráficos >500 kB | Control total de accesibilidad WCAG AA+, estética editorial propia y bundle ligero (~91 kB gzip) apto para redes móviles rurales del Mantaro. |
| **ADR-005** | **PBKDF2-HMAC-SHA256 (260k iter) + JWT HS256 + RBAC** | Contraseñas en texto plano o sesiones en memoria sin expiración | Cumple recomendaciones OWASP, evita dependencia de binarios C problemáticos y permite control granular de roles (`PRODUCTOR`, `COMPRADOR`, `ADMIN`). |
| **ADR-006** | **Docker Compose + Nginx + Caddy (perfil TLS)** | Despliegue manual sin contenedores directamente en el host | Reproducibilidad total entre entornos, aislamiento de red interna para PostgreSQL y obtención automática de certificados HTTPS. |

---

## 3. Diagrama de Casos de Uso (UML)

```mermaid
flowchart LR
    P["Productor Agrícola"]
    C["Comprador Mayorista"]
    A["Administrador"]

    UC1(["Registrarse con consentimiento Ley 29733"])
    UC2(["Explorar y filtrar catálogo agrícola"])
    UC3(["Publicar cosecha y lotes en kg"])
    UC4(["Registrar ingresos, mermas y ajustes Kardex"])
    UC5(["Generar pedido con reserva ACID"])
    UC6(["Gestionar estados y cancelar pedido"])
    UC7(["Calcular flete, rentabilidad y sensibilidad"])
    UC8(["Comparar rentabilidad multi-mercado"])
    UC9(["Consultar KPIs y pronóstico de demanda"])
    UC10(["Auditar eventos de seguridad y exportar CSV"])

    P --> UC1
    P --> UC2
    P --> UC3
    P --> UC4
    P --> UC6
    P --> UC7
    P --> UC8
    P --> UC9

    C --> UC1
    C --> UC2
    C --> UC5
    C --> UC6
    C --> UC7

    A --> UC3
    A --> UC4
    A --> UC6
    A --> UC9
    A --> UC10
```

---

## 4. Diagrama de Clases de Dominio (UML)

```mermaid
classDiagram
    class User {
        +int id
        +string full_name
        +string email
        +string role
        +bool privacy_consent_accepted
    }
    class District {
        +int id
        +string name
        +string province
        +int altitude_masl
        +bool is_producing_zone
    }
    class Product {
        +int id
        +string name
        +string variety
        +string quality_grade
        +Decimal price_per_kg_pen
        +Decimal production_cost_per_kg_pen
    }
    class InventoryLot {
        +int id
        +string lot_code
        +date harvest_date
        +Decimal initial_kg
        +Decimal available_kg
        +Decimal reserved_kg
        +Decimal sold_kg
        +Decimal merma_kg
        +string status
    }
    class InventoryMovement {
        +int id
        +string movement_type
        +Decimal quantity_kg
        +string reason
    }
    class Order {
        +int id
        +string order_code
        +string status
        +Decimal subtotal_pen
        +Decimal estimated_logistics_pen
        +Decimal total_pen
        +Decimal total_kg
    }
    class OrderItem {
        +int id
        +Decimal quantity_kg
        +Decimal unit_price_pen
        +Decimal line_total_pen
    }

    User "1" --> "0..*" Product : publica
    District "1" --> "0..*" Product : origina
    Product "1" --> "1..*" InventoryLot : gestiona
    InventoryLot "1" --> "1..*" InventoryMovement : registra_kardex
    User "1" --> "0..*" Order : compra
    Order "1" *-- "1..*" OrderItem : contiene
    InventoryLot "1" --> "0..*" OrderItem : abastece
```

---

## 5. Diagrama de Secuencia — Creación de Pedido con Reserva ACID (OE02)

```mermaid
sequenceDiagram
    actor Comprador
    participant UI as Frontend React
    participant API as FastAPI Orders
    participant INV as InventoryService
    participant LOG as LogisticsMath
    participant DB as PostgreSQL

    Comprador->>UI: Solicita 200 kg de Papa Huayro + Mercado destino
    UI->>API: POST /api/v1/orders (Bearer JWT)
    API->>DB: Consulta lote y valida pedido mínimo + estado activo
    alt Stock insuficiente (available_kg < 200)
        API-->>UI: 409 Conflict (Stock insuficiente, sin sobreventa)
    else Stock suficiente
        API->>LOG: Calcula flete estimado según RouteDistance
        LOG-->>API: estimated_logistics_pen (PEN)
        API->>DB: INSERT Order (PENDIENTE)
        API->>INV: reserve_stock_for_order(lot, 200 kg)
        INV->>DB: UPDATE available_kg -= 200, reserved_kg += 200
        INV->>DB: INSERT InventoryMovement (RESERVA)
        API->>DB: INSERT OrderItem + AuditLog + COMMIT
        API-->>UI: 201 Created (OrderOut con código PED-YYYY-XXXXXX)
    end
```

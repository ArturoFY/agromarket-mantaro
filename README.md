# AgroMarket Mantaro

**Sistema integrado de comercialización agrícola inteligente para mejorar la gestión comercial y logística de los productores agrícolas del Valle del Mantaro (Junín, Perú).**

- **Reto universitario:** Agroconecta Mantaro — Track 2: Integración de Sistemas (ciclos V–VII)
- **Ubicación objetivo:** Valle del Mantaro (Huancayo, Chupaca, Concepción, Jauja y corredores comerciales)
- **Moneda / Unidad / Zona horaria:** Soles peruanos (`PEN`, `S/`) · Kilogramo (`kg`) · `America/Lima` (UTC-5)

---

## Módulos implementados (OE01–OE05)

| Objetivo | Módulo | Implementación principal |
|---|---|---|
| **OE01** | Comercialización digital | Catálogo agrícola filtrable por distrito/categoría/calidad, perfiles Productor/Comprador/Admin con RBAC y consentimiento Ley N° 29733 (`backend/app/api/v1/catalog.py`, `frontend/src/pages/MarketplacePage.tsx`) |
| **OE02** | Inventarios y pedidos ACID | Control por lote de cosecha en `kg`, Kardex inmutable (`INGRESO`, `RESERVA`, `VENTA`, `LIBERACION`, `MERMA`, `AJUSTE`), prevención de sobreventa y devolución automática al cancelar (`backend/app/services/inventory_service.py`, `backend/app/api/v1/orders.py`) |
| **OE03** | Modelos matemáticos logísticos y rentabilidad | Costo de transporte ajustado por dificultad vial andina, peajes, chofer, empaque/estiba, merma económica, utilidad neta, margen, ROI, precio y volumen de equilibrio, análisis de sensibilidad y comparador multi-mercado (`backend/app/services/logistics_math.py`) |
| **OE04** | Analítica de datos y estimación de demanda | KPIs transaccionales, índice de calidad de datos (`CG05N2`), exportación CSV y pronóstico comparando WMA-3, Holt Doble Exponencial y Regresión Lineal Estacional con backtesting (`MAE`, `RMSE`, `MAPE`) (`backend/app/services/demand_analytics.py`) |
| **OE05** | Validación, seguridad y despliegue VPS | Suite `pytest` (unitarias, integración, seguridad/RBAC), cabeceras OWASP, rate-limiting, bitácora de auditoría, `docker-compose.yml` con PostgreSQL 16 + Nginx + Caddy HTTPS y scripts de respaldo (`infra/`) |

---

## Ejecución rápida en desarrollo

### 1. Backend (FastAPI + SQLAlchemy)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Documentación interactiva OpenAPI/Swagger: `http://localhost:8000/docs`

### 2. Frontend (React + Vite + TypeScript)
```bash
cd frontend
npm install
npm run dev
```
Aplicación web en desarrollo: `http://localhost:5173`

### 3. Pruebas automatizadas (QA / OE05)
```bash
cd backend
.venv/bin/pytest -v
```

---

## Despliegue en VPS Ubuntu con Docker Compose (CES03N2)

```bash
cp .env.example .env
# Editar .env con contraseñas fuertes y JWT_SECRET_KEY (openssl rand -hex 32)
chmod +x infra/*.sh
./infra/deploy-vps.sh            # HTTP en puerto 8080 (o --tls con dominio HTTPS automático)
```

---

## Cuentas de demostración (evaluación de roles RBAC)

| Rol | Correo | Contraseña |
|---|---|---|
| **Productor** | `productor@agromarket.pe` | `Mantaro2026!` |
| **Comprador** | `comprador@agromarket.pe` | `Mantaro2026!` |
| **Administrador** | `admin@agromarket.pe` | `AdminMantaro2026!` |

---

## Documentación académica y técnica (`docs/`)

1. [`docs/01-matriz-trazabilidad.md`](docs/01-matriz-trazabilidad.md) — Matriz de trazabilidad de las 11 competencias (`CG01N2`–`CES05N2`)
2. [`docs/02-planificacion-bitacora-gobierno.md`](docs/02-planificacion-bitacora-gobierno.md) — Planificación, bitácora técnica, presupuesto en PEN y matriz de riesgos
3. [`docs/03-arquitectura-uml-adrs.md`](docs/03-arquitectura-uml-adrs.md) — Arquitectura modular, ADRs y diagramas UML
4. [`docs/04-modelo-datos-3fn.md`](docs/04-modelo-datos-3fn.md) — Modelo ER en 3FN, restricciones, índices y diccionario de datos
5. [`docs/05-modelos-matematicos-analitica.md`](docs/05-modelos-matematicos-analitica.md) — Formulación matemática de OE03 y OE04
6. [`docs/06-seguridad-ciudadania-investigacion.md`](docs/06-seguridad-ciudadania-investigacion.md) — Seguridad OWASP, Ley N° 29733, accesibilidad e instrumentos de campo
7. [`docs/07-infraestructura-vps-manual.md`](docs/07-infraestructura-vps-manual.md) — Topología VPS, guía de despliegue, respaldos y manual de usuario

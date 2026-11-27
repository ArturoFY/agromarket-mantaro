# Planificación, Bitácora Técnica y Gobierno de TI (CG01N2 · CES04N2)

## 1. Alcance del proyecto

**AgroMarket Mantaro** desarrolla un sistema web integrado en español (`es-PE`) orientado a productores agrícolas y compradores mayoristas del Valle del Mantaro (Junín, Perú), con operaciones expresadas en soles peruanos (`PEN`) y kilogramos (`kg`), bajo zona horaria `America/Lima`.

### Dentro del alcance (Versión 1.0)
- Comercialización digital directa (catálogo, filtros por distrito/categoría/calidad, publicación de cosechas).
- Inventario por lote físico en `kg` con Kardex inmutable y gestión transaccional de pedidos (ACID).
- Modelos matemáticos de costos logísticos, merma en tránsito, rentabilidad, punto de equilibrio, sensibilidad y comparador multi-mercado.
- Analítica comercial en vivo, calidad de datos y estimación de demanda mensual con backtesting.
- Infraestructura contenerizada lista para despliegue en VPS Ubuntu con HTTPS y respaldos automatizados.

### Fuera del alcance de la Versión 1.0 (roadmap futuro)
- Pasarela de pagos en línea con liquidación bancaria automatizada (Culqi/Niubiz/Yape API).
- Facturación electrónica directa ante SUNAT (UBL 2.1).
- Aplicación móvil nativa offline-first para Android (actualmente cubierto vía web móvil ligera).

---

## 2. Planificación por Sprints (Metodología ágil iterativa)

| Sprint | Enfoque principal | Entregables clave | Objetivos cubiertos |
|---|---|---|---|
| **Sprint 1** | Arquitectura, modelo 3FN, seguridad y catálogo | Esquema relacional, JWT/RBAC, Ley 29733, API y UI de comercialización | OE01, CES01N2, CES02N2, CG04N2 |
| **Sprint 2** | Inventarios ACID, Kardex y flujo de pedidos | Reservas atómicas, prevención de sobreventa, devolución al cancelar, flujo de estados | OE02, CES02N2, CG05N2 |
| **Sprint 3** | Motores matemáticos y analítica de demanda | Calculadora logística, comparador multi-mercado, pronóstico WMA/Holt/Estacional OLS + gráficos | OE03, OE04, CE01N2, CG05N2 |
| **Sprint 4** | Infraestructura VPS, QA y documentación integral | Docker Compose, Caddy TLS, scripts backup/UFW, suite `pytest`, manuales y validación de campo | OE05, CES03N2, CG03N2, CES04N2 |

---

## 3. Bitácora Técnica y Registro de Mejoras (CG01N2)

| Fecha | Decisión / Hallazgo técnico | Acción tomada y justificación | Impacto |
|---|---|---|---|
| Fase inicial | Evaluación de arquitectura: Microservicios vs. Monolito Modular | Se eligió **Monolito Modular** (`ADR-001`) para mantener transacciones ACID directas entre `orders` e `inventory_lots` y reducir consumo de RAM en un VPS económico. | Menor complejidad operativa y cero inconsistencias distribuidas. |
| Fase inicial | Precisión monetaria en `PEN` y peso en `kg` | Se descartó `float` en favor de `Decimal` (`Numeric(10,2)` y `Numeric(12,2)`) tanto en SQLAlchemy como en `logistics_math.py`. | Eliminación de errores de redondeo binario en cálculos financieros. |
| Fase de pruebas QA | **Hallazgo crítico en `test_math_models.py`**: `SEASONAL_OLS` registró `MAPE = 6.00%` en una serie estacional sintética sin ruido durante el backtesting de 20 meses. | Causa raíz identificada: al estimar OLS sobre 20 meses (corte no múltiplo de 12), los meses pico del primer semestre aparecen duplicados y sesgan al alza la pendiente. Se implementó **desestacionalización iterativa (5 pasadas)** antes de ajustar la tendencia OLS. | El MAPE en validación retrospectiva bajó de `6.00%` a `< 0.50%`, validando la solidez estadística del motor OE04. |
| Fase frontend | Peso del bundle para zonas rurales del Mantaro | Se implementó el frontend con **Vanilla CSS** (sin frameworks CSS pesados) y **gráficos SVG nativos** sin librerías pesadas de charting. | Bundle JavaScript final de `90.56 kB` gzip y CSS de `3.50 kB` gzip, optimizado para redes 3G/4G rurales. |
| Fase seguridad | Hash de contraseñas portable en Python 3.12 | Se implementó `PBKDF2-HMAC-SHA256` con 260,000 iteraciones, salt aleatorio de 16 bytes y comparación en tiempo constante (`hmac.compare_digest`). | Conformidad con guías OWASP sin dependencias C frágiles. |

---

## 4. Estimación de Recursos y Presupuesto Referencial (PEN) — CES04N2

> *Nota: Montos estimados referenciales de infraestructura para un piloto universitario/comunitario de 6 meses (verificar cotizaciones vigentes del proveedor VPS elegido por el equipo).*

| Rubro | Especificación técnica | Costo mensual est. (PEN) | Total 6 meses (PEN) |
|---|---|---|---|
| Servidor VPS Linux | 2 vCPU, 4 GB RAM, 60 GB SSD, Ubuntu 24.04 LTS | S/ 45.00 | S/ 270.00 |
| Dominio web | `.pe` o `.com` anual (prorrateado) | S/ 12.00 | S/ 72.00 |
| Certificados TLS/HTTPS | Let's Encrypt automático vía Caddy | S/ 0.00 | S/ 0.00 |
| Software base (Stack) | Python, FastAPI, PostgreSQL 16, React, Docker, Nginx (Open Source) | S/ 0.00 | S/ 0.00 |
| Almacenamiento externo de respaldos | Bucket S3/B2 básico para réplica offsite de `pg_dump` | S/ 8.00 | S/ 48.00 |
| **Total operativo de infraestructura** | **Entorno productivo completo** | **S/ 65.00 / mes** | **S/ 390.00** |

---

## 5. Matriz de Riesgos de TI y Mitigación

| ID | Riesgo | Prob. | Impacto | Estrategia de mitigación implementada |
|---|---|---|---|---|
| **R-01** | Sobreventa por pedidos concurrentes sobre un mismo lote | Media | Alto | Transacciones ACID en `orders.py` e `inventory_service.py` + restricciones `CHECK (available_kg >= 0)` en PostgreSQL. |
| **R-02** | Pérdida de datos por fallo de disco en VPS | Baja | Crítico | Script `infra/backup-db.sh` con `pg_dump` comprimido diario, retención de 14 días y procedimiento probado `restore-db.sh`. |
| **R-03** | Acceso no autorizado o escalación de privilegios | Media | Alto | JWT firmado con expiración, RBAC estricto (`require_roles`), rate-limiting en login/registro, firewall UFW y `audit_logs`. |
| **R-04** | Datos de precios o distancias desactualizados frente al mercado real | Alta | Medio | Campos sobrescribibles en el simulador OE03 (precio de diésel, precio por plaza, merma y distancia) + carga flexible de series históricas. |
| **R-05** | Brecha digital o conectividad limitada en distritos rurales | Alta | Medio | Interfaz móvil responsiva, alto contraste WCAG AA+, lenguaje claro en español local y carga ligera (<100 kB gzip). |

---

## 6. Viabilidad e Indicadores de Gobierno de TI

- **Viabilidad técnica:** Alta. Stack maduro, multiplataforma, contenerizado y 100% software libre.
- **Viabilidad económica:** Alta. Costo de operación mensual inferior a S/ 70/mes para todo el ecosistema.
- **Viabilidad operativa:** Condicionada a la capacitación inicial a asociaciones de productores y validación en campo (ver [`06-seguridad-ciudadania-investigacion.md`](06-seguridad-ciudadania-investigacion.md)).
- **KPIs de gobierno:** Disponibilidad objetivo $\ge 99.0\%$ (monitoreada vía `/api/v1/health`), tasa de pruebas automatizadas aprobadas $= 100\%$, índice de completitud de datos $\ge 95\%$, RPO de respaldos $\le 24\text{ h}$.

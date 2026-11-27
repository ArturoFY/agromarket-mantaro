# Matriz de Trazabilidad — Rúbrica Track 2 (Integración de Sistemas)

> **Estado de la rúbrica oficial PDF:** Pendiente de carga del archivo `docs/rubrica-track2.pdf` por el equipo estudiantil. Esta matriz cubre las 11 competencias declaradas en el Prompt Maestro y se ajustará a los descriptores exactos de puntuación en cuanto se incorpore el PDF oficial en esta carpeta.

---

## Trazabilidad de Competencias → Evidencias Técnicas y Documentales

| Código | Competencia | Evidencias en Código / Infraestructura | Evidencias Documentales | Estado |
|---|---|---|---|---|
| **CG01N2** | Aprendizaje independiente | Estructura modular limpia, pruebas unitarias e iteración correctiva en `demand_analytics.py` | [`02-planificacion-bitacora-gobierno.md`](02-planificacion-bitacora-gobierno.md) (plan, bitácora y mejoras) | Implementado (en curso de actualización continua) |
| **CG02N2** | Investigación universitaria | Etiquetado explícito de datos de demostración vs. campo (`is_reference_dataset`) | [`06-seguridad-ciudadania-investigacion.md`](06-seguridad-ciudadania-investigacion.md) (metodología + instrumentos de campo listos) | Base lista; **pendiente carga de resultados reales de campo** |
| **CG03N2** | Comunicación integral | Documentación OpenAPI/Swagger (`/docs`), UI en español `es-PE` clara y consistente | [`03-arquitectura-uml-adrs.md`](03-arquitectura-uml-adrs.md), [`07-infraestructura-vps-manual.md`](07-infraestructura-vps-manual.md) | Implementado |
| **CG04N2** | Ciudadanía y desarrollo | Consentimiento obligatorio Ley N° 29733 en registro, RBAC, cabeceras OWASP, skip-link, contraste WCAG AA+, bundle ligero gzip (~91 kB) | [`06-seguridad-ciudadania-investigacion.md`](06-seguridad-ciudadania-investigacion.md) | Implementado |
| **CG05N2** | Manejo de información | Kardex inmutable de inventario, índice de calidad de datos (`completeness_pct`), exportación CSV, bitácora `audit_logs` | [`04-modelo-datos-3fn.md`](04-modelo-datos-3fn.md), [`05-modelos-matematicos-analitica.md`](05-modelos-matematicos-analitica.md) | Implementado |
| **CE01N2** | Integración de matemática en ingeniería | `backend/app/services/logistics_math.py`, `backend/app/services/demand_analytics.py`, `backend/tests/test_math_models.py` | [`05-modelos-matematicos-analitica.md`](05-modelos-matematicos-analitica.md) | Implementado y verificado |
| **CES01N2** | Desarrollo de software | Backend FastAPI modular, Frontend React+TS, pruebas `pytest` (`test_api_flow.py`, `test_security_audit.py`) | [`03-arquitectura-uml-adrs.md`](03-arquitectura-uml-adrs.md) | Implementado y verificado |
| **CES02N2** | Gestión de datos y analítica avanzada | 13 entidades normalizadas en 3FN (`entities.py`), restricciones `CHECK`/`UNIQUE`, índices compuestos, Alembic | [`04-modelo-datos-3fn.md`](04-modelo-datos-3fn.md) | Implementado |
| **CES03N2** | Infraestructura de redes y sistemas | `docker-compose.yml`, `Dockerfile` multi-etapa, `nginx.conf`, `infra/Caddyfile`, `deploy-vps.sh`, `backup-db.sh`, `setup-firewall-ufw.sh` | [`07-infraestructura-vps-manual.md`](07-infraestructura-vps-manual.md) | Listo para despliegue en VPS |
| **CES04N2** | Gestión y gobierno de TI | Control de versiones Git, configuración por entorno `.env.example`, auditoría administrativa | [`02-planificacion-bitacora-gobierno.md`](02-planificacion-bitacora-gobierno.md) (alcance, presupuesto PEN, riesgos, KPIs) | Implementado |
| **CES05N2** | Investigación e innovación en TI | Integración inédita de marketplace + Kardex ACID + optimizador logístico multi-mercado + pronóstico con backtesting automático | [`06-seguridad-ciudadania-investigacion.md`](06-seguridad-ciudadania-investigacion.md) | Prototipo validado técnicamente; **pendiente validación empírica con productores** |

---

## Lista de verificación de integridad académica (Pendientes de campo del equipo)

Para cumplir estrictamente el principio de no inventar evidencias, el equipo universitario deberá completar con datos reales:

1. Colocar el archivo oficial de la rúbrica en `docs/rubrica-track2.pdf` y revisar los criterios específicos de puntuación.
2. Aplicar los instrumentos de recolección de [`06-seguridad-ciudadania-investigacion.md`](06-seguridad-ciudadania-investigacion.md) a productores y compradores reales del Valle del Mantaro.
3. Incorporar citas bibliográficas verificables (p. ej. boletines oficiales de precios mayoristas del SIEA-MIDAGRI, censos INEI y bibliografía revisada por el equipo).
4. Documentar las evidencias reales de pruebas de usabilidad (tiempos de tarea, encuesta SUS aplicada a usuarios reales) y capturas del VPS en producción con su dominio o IP pública.

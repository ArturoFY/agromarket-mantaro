# Ciberseguridad, Ciudadanía Digital y Metodología de Investigación (CG02N2 · CG04N2 · CES05N2)

---

## 1. Controles de Ciberseguridad, Privacidad e Inclusión Digital (CG04N2)

### 1.1 Protección de Datos Personales (Ley N° 29733 — Perú)
- **Consentimiento previo e informado:** El endpoint `POST /api/v1/auth/register` rechaza cualquier alta que no registre aceptación explícita (`privacy_consent_accepted = true`) y persiste la marca temporal exacta `privacy_consent_at` en zona horaria `America/Lima`.
- **Minimización de datos:** Solo se solicitan datos estrictamente necesarios para la transacción agrícola (nombre, correo, rol, distrito y teléfono comercial opcional). No se recolectan datos sensibles ni bancarios.

### 1.2 Seguridad de Aplicaciones (Alineado a OWASP Top 10)
| Control | Implementación verificada |
|---|---|
| **Autenticación robusta** | Contraseñas cifradas con `PBKDF2-HMAC-SHA256` (260,000 iteraciones + salt aleatorio de 16 bytes + comparación en tiempo constante). |
| **Control de acceso (RBAC)** | Dependencia `require_roles(...)` valida permisos en backend en cada recurso protegido (un `COMPRADOR` no puede crear productos ni consultar `audit_logs`). |
| **Prevención de SQL Injection** | Uso exclusivo de consultas parametrizadas ORM SQLAlchemy 2.0 y validación estricta de esquemas Pydantic v2. |
| **Mitigación de fuerza bruta** | Limitador de tasa por ventana deslizante (`SimpleRateLimiter`) en `/auth/login` y `/auth/register`. |
| **Cabeceras de seguridad HTTP** | Middleware FastAPI + Nginx añaden `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`; Caddy activa HSTS en producción TLS. |
| **Auditoría inmutable** | La tabla `audit_logs` registra inicios de sesión exitosos/fallidos, publicaciones, pedidos, cambios de estado y movimientos de inventario. |

### 1.3 Accesibilidad e Inclusión Digital Rural
- **Contraste WCAG AA+:** Texto principal `#17231C` sobre `#FFFFFF` y `#F6F3EC` (relación de contraste > 12:1).
- **Navegación por teclado y semántica:** Enlace de salto (`skip-link`), foco visible (`:focus-visible`), etiquetas `label[for]` y roles `dialog`/`alert`.
- **Optimización para baja conectividad:** Compresión Gzip en Nginx y bundle JS ligero (~91 kB comprimido) pensado para teléfonos móviles en zonas agrícolas de Junín.

---

## 2. Metodología de Investigación Universitaria e Innovación (CG02N2 · CES05N2)

> **Declaración de integridad científica:** Ninguna entrevista, encuesta ni resultado de campo ha sido inventado en este repositorio. Las series históricas precargadas en la base de datos están marcadas explícitamente (`is_reference_dataset = True`) como datos técnicos de demostración para validar algoritmos, y deberán ser complementadas con datos reales obtenidos por el equipo en campo y fuentes públicas verificables (por ejemplo, boletines del SIEA-MIDAGRI e INEI).

### 2.1 Diseño Metodológico Sugerido
- **Tipo de investigación:** Aplicada con enfoque cuantitativo-descriptivo y desarrollo tecnológico (ingeniería de sistemas).
- **Problema central a validar en campo:** Asimetría de precios por intermediación, desconocimiento del costo logístico unitario real (flete + merma) y control empírico del stock poscosecha en pequeños y medianos productores del Valle del Mantaro.
- **Hipótesis de trabajo a contrastar:** *La integración de un sistema web de comercialización directa con control de inventario por lote, modelamiento matemático de fletes/rentabilidad y estimación de demanda mejora la trazabilidad comercial y reduce el error en la estimación de márgenes netos de los productores agrícolas del Valle del Mantaro.*
- **Variables e indicadores de validación:**
  - *Variable independiente:* Uso del sistema integrado AgroMarket Mantaro.
  - *Variables dependientes:* Tiempo de registro y cotización logística (minutos), precisión en estimación de costo unitario de transporte (%), porcentaje de control de mermas y stock (%), puntuación de usabilidad percibida (escala SUS 0–100).

---

## 3. Instrumentos de Recolección de Datos (Listos para Aplicar en Campo)

### Instrumento A — Encuesta estructurada para productores del Valle del Mantaro
*(Aplicar de forma presencial o digital en Huancayo, Chupaca, Concepción y Jauja; registrar fecha, distrito y consentimiento informado).*

1. **Distrito y cultivo principal:** ¿En qué distrito produce y cuáles son sus 2 cultivos principales por volumen (kg/campaña)?
2. **Canal de venta actual:** ¿A quién vende mayoritariamente su cosecha? `[ ] Acopiador en chacra  [ ] Mayorista en Huancayo  [ ] Mayorista en Lima  [ ] Venta directa en feria`
3. **Control de inventario y merma:** ¿Cómo registra hoy los kilogramos cosechados, vendidos y perdidos por merma? `[ ] No registra  [ ] Cuaderno  [ ] Hoja de cálculo  [ ] Aplicativo`
4. **Cálculo de flete y rentabilidad:** Antes de trasladar su carga, ¿calcula exactamente cuánto le cuesta el transporte por kilogramo incluyendo peajes, estiba y merma? `[ ] Nunca  [ ] A veces  [ ] Siempre`
5. **Conectividad y dispositivo:** ¿Cuenta con teléfono inteligente con acceso a internet en su distrito o vivienda? `[ ] Sí, señal estable  [ ] Sí, señal intermitente  [ ] No`
6. **Disposición de uso:** ¿Qué tan útil consideraría una herramienta gratuita que compare cuánto ganaría vendiendo su cosecha en Huancayo, Chupaca, Concepción, Jauja o Lima? *(Escala Likert 1 a 5).*

### Instrumento B — Guía de entrevista semiestructurada para compradores mayoristas
1. ¿Cuáles son los principales problemas al coordinar volúmenes (kg) y fechas de entrega con productores del valle?
2. ¿Con qué frecuencia ocurren quiebres de stock o diferencias de calidad/calibre al momento de la entrega?
3. ¿Qué información mínima necesita ver en una publicación digital antes de confirmar un pedido?

### Instrumento C — Protocolo de prueba de usabilidad y validación funcional (OE05)
Registrar en una tabla real durante pruebas con al menos 5 usuarios piloto:
- **Tarea 1 (Comprador):** Buscar un cultivo del distrito de Concepción y registrar un pedido verificando el flete estimado (registrar éxito Sí/No y tiempo en segundos).
- **Tarea 2 (Productor):** Publicar un lote de cosecha en kg y registrar una merma en el Kardex.
- **Tarea 3 (Productor):** Comparar la utilidad neta de vender 2,500 kg en Huancayo vs. Santa Anita (Lima) usando el módulo OE03.
- **Evaluación final:** Aplicar las 10 preguntas estándar de la *System Usability Scale (SUS)* y documentar observaciones reales de mejora.

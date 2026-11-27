# Infraestructura VPS, Topología de Red y Manual Técnico/Usuario (CES03N2 · CG03N2)

---

## 1. Topología de Red y Despliegue en VPS (CES03N2)

```mermaid
flowchart TB
    Internet["Internet (Productores y Compradores)"] -->|TCP 80 / 443| UFW["Firewall UFW Host VPS\n(Solo 22/limit, 80, 443)"]
    UFW --> Caddy["Contenedor Caddy\n(TLS 1.3 Let's Encrypt)"]
    Caddy -->|Red interna Docker| Nginx["Contenedor Frontend Nginx\n(SPA React + Proxy /api)"]
    Nginx -->|/api/v1/*| FastAPI["Contenedor Backend FastAPI\n(2 workers Uvicorn, usuario no-root)"]
    FastAPI -->|TCP 5432 interno| PG[("Contenedor PostgreSQL 16\nVolumen pg_data + TZ=America/Lima")]
    Cron["Cron del Host (02:00 a. m. Lima)"] -.->|pg_dump .sql.gz| PG
```

### Principios de endurecimiento de red aplicados
- **Aislamiento de base de datos:** PostgreSQL **no expone el puerto `5432` al exterior**; únicamente es accesible dentro de la red puente privada `internal` de Docker Compose.
- **Menor privilegio:** El backend corre como usuario no-root `agromarket` (`uid 1001`).
- **Firewall perimetral:** Script [`infra/setup-firewall-ufw.sh`](../infra/setup-firewall-ufw.sh) bloquea todo tráfico entrante salvo `SSH` (con rate-limit), `80/tcp` y `443/tcp`.
- **Disponibilidad y monitoreo:** Todos los servicios cuentan con política `restart: unless-stopped` y `HEALTHCHECK` activo contra `/api/v1/health` y `pg_isready`.

---

## 2. Guía Paso a Paso de Despliegue en tu VPS Ubuntu

### Prerrequisitos en el VPS (Ubuntu 22.04 / 24.04)
```bash
sudo apt-get update && sudo apt-get install -y git curl ca-certificates
# Instalar Docker Engine + Compose Plugin (guía oficial Docker)
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# Cerrar y reabrir sesión SSH para aplicar grupo docker
```

### Paso 1: Clonar el repositorio y configurar variables de entorno
```bash
git clone <URL_DE_TU_REPO_GITHUB> agromarket-mantaro
cd agromarket-mantaro
cp .env.example .env
```
Edita `.env` con `nano .env`:
- Genera una clave JWT segura con `openssl rand -hex 32` y pégala en `JWT_SECRET_KEY`.
- Define una contraseña robusta en `POSTGRES_PASSWORD`.
- Si tienes dominio apuntando a la IP del VPS (registro DNS `A`), configúralo en `DOMAIN_NAME` y añádelo a `CORS_ORIGINS`.

### Paso 2: Activar firewall y desplegar
```bash
chmod +x infra/*.sh
./infra/setup-firewall-ufw.sh

# Opción A: Con dominio y HTTPS automático (recomendado en producción)
./infra/deploy-vps.sh --tls

# Opción B: Sin dominio (acceso temporal por http://IP-DEL-VPS:8080)
# Recuerda abrir puerto 8080 en UFW: sudo ufw allow 8080/tcp
./infra/deploy-vps.sh
```

### Paso 3: Programar respaldos automáticos diarios (02:00 a. m. hora Lima)
```bash
(crontab -l 2>/dev/null; echo "0 2 * * * /home/$USER/agromarket-mantaro/infra/backup-db.sh >> /var/log/agromarket-backup.log 2>&1") | crontab -
```
Para restaurar un respaldo en caso de contingencia:
```bash
./infra/restore-db.sh infra/backups/agromarket_YYYYMMDD_HHMMSS.sql.gz
```

---

## 3. Manual Rápido de Usuario (CG03N2)

### Módulo 1: Mercado (OE01)
1. Ingrese al portal web y utilice los filtros superiores por **búsqueda**, **categoría**, **distrito del Valle del Mantaro** o **calidad**.
2. Revise el precio en `S/ / kg`, stock disponible en `kg` y pedido mínimo de cada cosecha.
3. Pulse **Solicitar pedido** (requiere iniciar sesión como Comprador o Admin), elija lote, cantidad en `kg` y mercado destino para reservar el inventario automáticamente.
4. Pulse **Flete** en cualquier tarjeta para llevar ese cultivo directamente al simulador matemático.

### Módulo 2: Inventarios y Pedidos (OE02)
1. Inicie sesión (puede probar con las cuentas demo del modal **Ingresar**).
2. En **Pedidos y despacho**, los productores pueden confirmar, preparar, despachar y marcar como entregado cada pedido; la cancelación devuelve el stock automáticamente al lote origen.
3. En **Lotes e inventario (Kardex)**, los productores pueden publicar nuevas cosechas con lote inicial y registrar movimientos de **MERMA**, **INGRESO** o **AJUSTE** con trazabilidad permanente.

### Módulo 3: Logística y Rentabilidad (OE03)
1. En **Calculadora individual**, seleccione origen, mercado destino, volumen en `kg`, vehículo, precio de venta y costo de producción.
2. Analice el diagnóstico de viabilidad, costo unitario por kilogramo, **Precio de Equilibrio (`P_eq`)**, **Volumen de Equilibrio (`Q_eq`)** y el gráfico de sensibilidad `-15%` a `+15%`.
3. En **Comparador multi-mercado**, ajuste los precios esperados por plaza (Huancayo, Chupaca, Concepción, Jauja, Tarma, Santa Anita Lima) para identificar qué mercado ofrece la mayor utilidad neta.

### Módulo 4: Analítica y Demanda (OE04)
1. Consulte el tablero de KPIs comerciales (GMV, stock, tasa de cumplimiento, merma global e índice de calidad de datos).
2. Elija un cultivo y horizonte (`2–6 meses`) para visualizar la curva histórica, la proyección con intervalo de confianza al 90% y la tabla de backtesting (`MAE`, `RMSE`, `MAPE`).
3. Los roles `PRODUCTOR` y `ADMIN` pueden descargar el reporte de pedidos en CSV.

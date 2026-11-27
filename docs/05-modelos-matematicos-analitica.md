# Formulación Matemática de Modelos Logísticos y de Demanda (CE01N2 · OE03 · OE04)

Todas las ecuaciones están implementadas en aritmética exacta (`Decimal`) dentro de [`logistics_math.py`](../backend/app/services/logistics_math.py) y [`demand_analytics.py`](../backend/app/services/demand_analytics.py), y verificadas mediante pruebas unitarias en [`test_math_models.py`](../backend/tests/test_math_models.py).

---

## 1. Modelo Matemático de Costos Logísticos de Transporte (OE03)

Sean:
- $Q > 0$: volumen cosechado a despachar ($\text{kg}$).
- $C_v > 0$: capacidad útil del vehículo asignado ($\text{kg}$).
- $d_{\text{km}} > 0$: distancia vial unidireccional entre el distrito productor y el mercado destino ($\text{km}$).
- $f_r \ge 1$: factor de dificultad vial andina (pendientes, trocha, cruce de altura como Ticlio).
- $R_v > 0$: rendimiento de combustible del vehículo ($\text{km/gal}$).
- $P_{\text{comb}}$: precio del combustible ($\text{PEN/gal}$).
- $c_{\text{mant}}$: costo variable de mantenimiento vehicular ($\text{PEN/km}$).
- $C_{\text{chofer}}, C_{\text{peaje}}$: costo fijo de chofer por viaje y peaje unidireccional ($\text{PEN}$).
- $c_{\text{emp}}, c_{\text{est}}, c_{\text{desc}}$: costos unitarios de empaque, estiba y descarga en mercado ($\text{PEN/kg}$).
- $m \in [0, 45]$: porcentaje de merma física en tránsito ($\%$).

### Ecuaciones operativas
1. **Número de viajes requeridos y tasa de ocupación:**
   $$N_{\text{viajes}} = \left\lceil \frac{Q}{C_v} \right\rceil, \qquad U = \frac{Q}{N_{\text{viajes}} \cdot C_v} \times 100\%$$
2. **Distancia efectiva ida y vuelta:**
   $$D_{\text{ef}} = 2 \cdot d_{\text{km}} \cdot f_r \cdot N_{\text{viajes}}$$
3. **Componentes de costo logístico directo ($\text{PEN}$):**
   $$C_{\text{comb}} = \frac{D_{\text{ef}}}{R_v} \cdot P_{\text{comb}}, \qquad C_{\text{mant}} = D_{\text{ef}} \cdot c_{\text{mant}}$$
   $$C_{\text{fijo}} = N_{\text{viajes}} \cdot \left(C_{\text{chofer}} + 2 \cdot C_{\text{peaje}}\right), \qquad C_{\text{manip}} = Q \cdot \left(c_{\text{emp}} + c_{\text{est}} + c_{\text{desc}}\right)$$
   $$C_{\text{log\_dir}} = C_{\text{comb}} + C_{\text{mant}} + C_{\text{fijo}} + C_{\text{manip}}$$
4. **Merma física y pérdida económica en tránsito:**
   $$Q_{\text{merma}} = Q \cdot \frac{m}{100}, \qquad Q_{\text{neto}} = Q - Q_{\text{merma}}, \qquad L_{\text{merma}} = Q_{\text{merma}} \cdot P_{\text{venta}}$$
   $$C_{\text{log\_total}} = C_{\text{log\_dir}} + L_{\text{merma}}, \qquad c_{\text{log\_unit}} = \frac{C_{\text{log\_dir}}}{Q}$$

---

## 2. Modelo de Rentabilidad Comercial, Equilibrio y Sensibilidad (OE03)

Sean $P_{\text{venta}}$ el precio de venta en destino ($\text{PEN/kg}$), $c_{\text{prod}}$ el costo de producción ($\text{PEN/kg}$) y $\tau$ la comisión de plaza ($\%$):

1. **Ingreso bruto efectivo y costo comercial total:**
   $$I_{\text{bruto}} = Q_{\text{neto}} \cdot P_{\text{venta}}, \qquad C_{\text{com}} = I_{\text{bruto}} \cdot \frac{\tau}{100}, \qquad C_{\text{prod}} = Q \cdot c_{\text{prod}}$$
   $$C_{\text{total}} = C_{\text{prod}} + C_{\text{log\_dir}} + C_{\text{com}}$$
2. **Utilidad neta, margen neto y retorno sobre costo (ROI):**
   $$U_{\text{neta}} = I_{\text{bruto}} - C_{\text{total}}, \qquad M_{\text{neto}} = \frac{U_{\text{neta}}}{I_{\text{bruto}}} \times 100\%, \qquad \text{ROI} = \frac{U_{\text{neta}}}{C_{\text{total}}} \times 100\%$$
3. **Precio de equilibrio ($P_{\text{eq}}$ donde $U_{\text{neta}} = 0$):**
   $$P_{\text{eq}} = \frac{C_{\text{prod}} + C_{\text{log\_dir}}}{Q_{\text{neto}} \cdot \left(1 - \frac{\tau}{100}\right)}$$
4. **Volumen de equilibrio ($Q_{\text{eq}}$ para cubrir costos fijos de ruta $F_{\text{ruta}} = C_{\text{comb}} + C_{\text{mant}} + C_{\text{fijo}}$):**
   $$mc_u = P_{\text{venta}} \cdot \left(1 - \frac{m}{100}\right)\left(1 - \frac{\tau}{100}\right) - c_{\text{prod}} - \left(c_{\text{emp}} + c_{\text{est}} + c_{\text{desc}}\right)$$
   $$Q_{\text{eq}} = \frac{F_{\text{ruta}}}{mc_u} \quad (\text{si } mc_u > 0)$$
5. **Análisis de sensibilidad y comparación de escenarios:**
   - Se evalúa $U_{\text{neta}}(\delta)$ para variaciones de precio $\delta \in \{-15\%, -10\%, -5\%, 0\%, +5\%, +10\%, +15\%\}$.
   - El comparador multi-mercado ordena plazas destino por $\max U_{\text{neta}, k}$ para determinar el canal óptimo.

---

## 3. Modelos de Estimación de Demanda Agrícola (OE04)

Sobre la serie histórica mensual $\{Y_1, Y_2, \dots, Y_n\}$ ($\text{kg}$), el motor evalúa tres modelos transparentes:

1. **Promedio Móvil Ponderado (`WMA_3`):**
   $$\hat{Y}_t = 0.50\,Y_{t-1} + 0.30\,Y_{t-2} + 0.20\,Y_{t-3}$$
2. **Suavizamiento Exponencial Doble de Holt (`HOLT_LINEAR`, $\alpha = 0.45, \beta = 0.20$):**
   $$L_t = \alpha Y_t + (1 - \alpha)(L_{t-1} + T_{t-1}), \qquad T_t = \beta(L_t - L_{t-1}) + (1 - \beta)T_{t-1}, \qquad \hat{Y}_{t+h} = L_t + h\,T_t$$
3. **Regresión Lineal con Descomposición Estacional Multiplicativa Iterativa (`SEASONAL_OLS`):**
   - Se ejecutan 5 iteraciones de desestacionalización ($Y_t^* = Y_t / S_{\text{mes}(t)}$) y ajuste por mínimos cuadrados ordinarios ($a + b \cdot t$), normalizando $\frac{1}{12}\sum_{m=1}^{12} S_m = 1$, lo cual elimina el sesgo de pendiente cuando el conjunto de entrenamiento no es múltiplo exacto de 12 meses.
   $$\hat{Y}_{t+h} = \max\left(0,\; (a + b \cdot (t + h)) \cdot S_{\text{mes}(t+h)}\right)$$

### Métricas de evaluación (Backtesting) e Intervalo de Confianza
$$\text{MAE} = \frac{1}{k}\sum_{i=1}^{k} |Y_i - \hat{Y}_i|, \qquad \text{RMSE} = \sqrt{\frac{1}{k}\sum_{i=1}^{k} (Y_i - \hat{Y}_i)^2}, \qquad \text{MAPE} = \frac{100}{k}\sum_{i=1}^{k} \frac{|Y_i - \hat{Y}_i|}{Y_i}$$

Se selecciona automáticamente el modelo con menor **RMSE**, y se construye una banda empírica al $90\%$ de confianza:
$$\text{IC}_{90\%}(h) = \hat{Y}_{n+h} \pm 1.645 \cdot \text{RMSE} \cdot \sqrt{1 + 0.15\,(h - 1)}$$

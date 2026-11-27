import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  Lock,
  PackagePlus,
  Plus,
  RefreshCw,
  Truck,
  X,
} from 'lucide-react';
import { api, ApiError, formatDateLima, formatKg, formatPen } from '../services/api';
import type {
  Category,
  District,
  InventoryLotDetail,
  InventoryMovement,
  Order,
  Product,
  UserPublic,
} from '../types/api';

interface OperationsPageProps {
  user: UserPublic | null;
  token: string | null;
  districts: District[];
  categories: Category[];
  onRequireAuth: () => void;
  onDataChanged: () => void;
}

const ORDER_STATUS_BADGE: Record<string, string> = {
  PENDIENTE: 'badge-warn',
  CONFIRMADO: 'badge-info',
  EN_PREPARACION: 'badge-info',
  EN_TRANSITO: 'badge-info',
  ENTREGADO: 'badge-ok',
  CANCELADO: 'badge-danger',
};

const NEXT_PRODUCER_STEPS: Record<string, { label: string; status: string }[]> = {
  PENDIENTE: [
    { label: 'Confirmar pedido', status: 'CONFIRMADO' },
    { label: 'Cancelar', status: 'CANCELADO' },
  ],
  CONFIRMADO: [
    { label: 'Iniciar preparación', status: 'EN_PREPARACION' },
    { label: 'Enviar en tránsito', status: 'EN_TRANSITO' },
    { label: 'Cancelar', status: 'CANCELADO' },
  ],
  EN_PREPARACION: [
    { label: 'Despachar en tránsito', status: 'EN_TRANSITO' },
    { label: 'Cancelar', status: 'CANCELADO' },
  ],
  EN_TRANSITO: [
    { label: 'Marcar entregado', status: 'ENTREGADO' },
    { label: 'Cancelar', status: 'CANCELADO' },
  ],
};

export function OperationsPage({
  user,
  token,
  districts,
  categories,
  onRequireAuth,
  onDataChanged,
}: OperationsPageProps) {
  const [subtab, setSubtab] = useState<'orders' | 'inventory'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [lots, setLots] = useState<InventoryLotDetail[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'danger'; msg: string } | null>(null);

  // Modales de productor
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [movementLot, setMovementLot] = useState<InventoryLotDetail | null>(null);
  const [mvType, setMvType] = useState<'MERMA' | 'INGRESO' | 'AJUSTE'>('MERMA');
  const [mvQty, setMvQty] = useState('25');
  const [mvReason, setMvReason] = useState('');

  // Formulario nuevo producto + lote
  const [newProd, setNewProd] = useState({
    category_id: categories[0]?.id ?? 1,
    district_id: districts.find((d) => d.is_producing_zone)?.id ?? 1,
    name: '',
    variety: '',
    quality_grade: 'PRIMERA',
    price_per_kg_pen: '2.50',
    production_cost_per_kg_pen: '1.30',
    min_order_kg: '50',
    description: '',
    initial_lot_kg: '1000',
    storage_location: 'Almacén Comunal del Valle',
  });

  const loadAll = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [ordList, lotList, mvList, prodList] = await Promise.all([
        api.getOrders(token),
        api.getLots(token, user?.role === 'PRODUCTOR'),
        api.getMovements(token, 40),
        api.getProducts(),
      ]);
      setOrders(ordList);
      setLots(lotList);
      setMovements(mvList);
      setProducts(prodList);
    } catch (err) {
      setFeedback({
        type: 'danger',
        msg: err instanceof ApiError ? err.message : 'Error cargando operaciones.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.id]);

  if (!user || !token) {
    return (
      <div className="surface-card" style={{ maxWidth: '620px', margin: '2rem auto', textAlign: 'center', padding: '2.5rem' }}>
        <Lock size={34} color="var(--brand-primary)" />
        <h1 style={{ fontSize: '1.5rem', marginTop: '0.8rem' }}>Gestión de Inventarios y Pedidos (OE02)</h1>
        <p style={{ color: 'var(--ink-secondary)', marginTop: '0.5rem', marginBottom: '1.4rem' }}>
          Inicie sesión como <strong>Productor</strong>, <strong>Comprador</strong> o <strong>Administrador</strong> para
          controlar lotes de cosecha en kilogramos, registrar mermas en el Kardex y dar seguimiento transaccional a sus
          pedidos.
        </p>
        <button type="button" className="btn btn-primary" onClick={onRequireAuth}>
          Iniciar sesión o usar cuenta demo
        </button>
      </div>
    );
  }

  const canManageInventory = user.role === 'PRODUCTOR' || user.role === 'ADMIN';

  const handleStatusChange = async (orderId: number, status: string) => {
    setFeedback(null);
    try {
      const updated = await api.updateOrderStatus(
        orderId,
        status,
        token,
        status === 'CANCELADO' ? 'Cancelado desde panel operativo (liberación automática de stock)' : undefined
      );
      setFeedback({
        type: 'ok',
        msg: `Pedido ${updated.order_code} actualizado a ${updated.status}.${
          status === 'CANCELADO' ? ' El inventario reservado fue restaurado automáticamente.' : ''
        }`,
      });
      await loadAll();
      onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'danger',
        msg: err instanceof ApiError ? err.message : 'No se pudo actualizar el estado del pedido.',
      });
    }
  };

  const handlePublishProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const created = await api.createProduct(
        {
          ...newProd,
          price_per_kg_pen: Number(newProd.price_per_kg_pen),
          production_cost_per_kg_pen: Number(newProd.production_cost_per_kg_pen),
          min_order_kg: Number(newProd.min_order_kg),
          initial_lot_kg: Number(newProd.initial_lot_kg),
        },
        token
      );
      setShowPublishModal(false);
      setFeedback({
        type: 'ok',
        msg: `Producto "${created.name}" publicado con lote inicial de ${formatKg(created.total_available_kg)}.`,
      });
      await loadAll();
      onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'danger',
        msg: err instanceof ApiError ? err.message : 'No se pudo publicar el producto.',
      });
    }
  };

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movementLot) return;
    setFeedback(null);
    try {
      const updated = await api.recordMovement(
        movementLot.id,
        { movement_type: mvType, quantity_kg: Number(mvQty), reason: mvReason },
        token
      );
      setMovementLot(null);
      setMvReason('');
      setFeedback({
        type: 'ok',
        msg: `Movimiento ${mvType} registrado en lote ${updated.lot_code}. Stock disponible actual: ${formatKg(updated.available_kg)}.`,
      });
      await loadAll();
      onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'danger',
        msg: err instanceof ApiError ? err.message : 'Error registrando el movimiento en el Kardex.',
      });
    }
  };

  const totalAvail = lots.reduce((a, l) => a + Number(l.available_kg), 0);
  const totalRes = lots.reduce((a, l) => a + Number(l.reserved_kg), 0);
  const totalSold = lots.reduce((a, l) => a + Number(l.sold_kg), 0);
  const totalMerma = lots.reduce((a, l) => a + Number(l.merma_kg), 0);

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Inventarios por lote y gestión de pedidos (OE02)</h1>
          <p className="section-lead">
            Control ACID en kilogramos con trazabilidad de Kardex. Cada pedido reserva stock atómicamente y cualquier
            cancelación devuelve el inventario sin intervención manual.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          {canManageInventory && (
            <button type="button" className="btn btn-primary" onClick={() => setShowPublishModal(true)}>
              <PackagePlus size={17} />
              Publicar cosecha + lote
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={loadAll} disabled={loading}>
            <RefreshCw size={16} />
            Actualizar
          </button>
        </div>
      </div>

      {feedback && (
        <div className={`notice-box ${feedback.type === 'ok' ? 'notice-ok' : 'notice-danger'}`} style={{ marginBottom: '1.25rem' }}>
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Stock disponible</div>
          <div className="kpi-value" style={{ color: 'var(--brand-primary)' }}>{formatKg(totalAvail)}</div>
          <div className="kpi-sub">{lots.length} lotes registrados</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Reservado en pedidos</div>
          <div className="kpi-value" style={{ color: 'var(--status-info)' }}>{formatKg(totalRes)}</div>
          <div className="kpi-sub">Bloqueado por transacciones activas</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Volumen entregado</div>
          <div className="kpi-value">{formatKg(totalSold)}</div>
          <div className="kpi-sub">Ventas consolidadas</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Merma registrada</div>
          <div className="kpi-value" style={{ color: 'var(--status-danger)' }}>{formatKg(totalMerma)}</div>
          <div className="kpi-sub">Pérdida poscosecha auditada</div>
        </div>
      </div>

      <div className="subtabs">
        <button
          type="button"
          className={`subtab-btn ${subtab === 'orders' ? 'active' : ''}`}
          onClick={() => setSubtab('orders')}
        >
          Pedidos y despacho ({orders.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subtab === 'inventory' ? 'active' : ''}`}
          onClick={() => setSubtab('inventory')}
        >
          Lotes e inventario Kardex ({lots.length})
        </button>
      </div>

      {subtab === 'orders' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {orders.length === 0 ? (
            <div className="surface-card" style={{ textAlign: 'center', padding: '2.2rem' }}>
              <Truck size={30} color="var(--ink-muted)" />
              <h3 style={{ marginTop: '0.6rem' }}>Aún no tiene pedidos registrados</h3>
              <p style={{ color: 'var(--ink-secondary)', marginTop: '0.25rem' }}>
                Explore el catálogo en el módulo Mercado para generar su primer pedido agrícola.
              </p>
            </div>
          ) : (
            orders.map((ord) => {
              const canProducerAct = user.role === 'ADMIN' || ord.producer_id === user.id;
              const canBuyerCancel =
                ord.buyer_id === user.id && (ord.status === 'PENDIENTE' || ord.status === 'CONFIRMADO');
              const steps = NEXT_PRODUCER_STEPS[ord.status] || [];

              return (
                <article key={ord.id} className="surface-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '1rem',
                      flexWrap: 'wrap',
                      marginBottom: '0.9rem',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                        <span className="mono" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                          {ord.order_code}
                        </span>
                        <span className={`badge ${ORDER_STATUS_BADGE[ord.status] || 'badge-neutral'}`}>
                          {ord.status.replace('_', ' ')}
                        </span>
                        <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                          {formatDateLima(ord.created_at)}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: '0.3rem' }}>
                        <strong>Productor:</strong> {ord.producer_name} · <strong>Comprador:</strong> {ord.buyer_name}
                      </div>
                      <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
                        Entrega: {ord.delivery_address}
                        {ord.destination_market_name ? ` (${ord.destination_market_name})` : ''}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div className="mono" style={{ fontSize: '1.28rem', fontWeight: 700, color: 'var(--brand-primary)' }}>
                        {formatPen(ord.total_pen)}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                        Subtotal {formatPen(ord.subtotal_pen)} + Flete est. {formatPen(ord.estimated_logistics_pen)} ·{' '}
                        <strong>{formatKg(ord.total_kg)}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="table-wrap" style={{ marginBottom: '0.9rem' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Producto</th>
                          <th>Lote</th>
                          <th>Cantidad</th>
                          <th>Precio unit.</th>
                          <th>Importe</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ord.items.map((it) => (
                          <tr key={it.id}>
                            <td><strong>{it.product_name}</strong></td>
                            <td className="mono">{it.lot_code}</td>
                            <td className="mono">{formatKg(it.quantity_kg)}</td>
                            <td className="mono">{formatPen(it.unit_price_pen)}/kg</td>
                            <td className="mono"><strong>{formatPen(it.line_total_pen)}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {(canProducerAct || canBuyerCancel) && (
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {canProducerAct &&
                        steps.map((st) => (
                          <button
                            key={st.status}
                            type="button"
                            className={`btn btn-sm ${
                              st.status === 'CANCELADO' ? 'btn-danger-outline' : 'btn-primary'
                            }`}
                            onClick={() => handleStatusChange(ord.id, st.status)}
                          >
                            {st.status !== 'CANCELADO' && <ArrowRight size={14} />}
                            {st.label}
                          </button>
                        ))}

                      {!canProducerAct && canBuyerCancel && (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger-outline"
                          onClick={() => handleStatusChange(ord.id, 'CANCELADO')}
                        >
                          Cancelar pedido y liberar stock
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Lote / Cultivo</th>
                  <th>Distrito / Almacén</th>
                  <th>Cosecha</th>
                  <th>Disponible</th>
                  <th>Reservado</th>
                  <th>Vendido / Merma</th>
                  <th>Composición</th>
                  {canManageInventory && <th>Acción</th>}
                </tr>
              </thead>
              <tbody>
                {lots.map((l) => {
                  const init = Math.max(1, Number(l.initial_kg));
                  const pAvail = (Number(l.available_kg) / init) * 100;
                  const pRes = (Number(l.reserved_kg) / init) * 100;
                  const pSold = (Number(l.sold_kg) / init) * 100;
                  const pMerma = (Number(l.merma_kg) / init) * 100;

                  return (
                    <tr key={l.id}>
                      <td>
                        <div className="mono" style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--brand-primary)' }}>
                          {l.lot_code}
                        </div>
                        <div><strong>{l.product_name}</strong> ({l.variety})</div>
                      </td>
                      <td>
                        <div>{l.district_name}</div>
                        <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>{l.storage_location}</div>
                      </td>
                      <td className="mono" style={{ fontSize: '0.82rem' }}>{l.harvest_date}</td>
                      <td className="mono"><strong>{formatKg(l.available_kg)}</strong></td>
                      <td className="mono" style={{ color: 'var(--status-info)' }}>{formatKg(l.reserved_kg)}</td>
                      <td className="mono" style={{ fontSize: '0.82rem' }}>
                        <div>{formatKg(l.sold_kg)} vend.</div>
                        <div style={{ color: Number(l.merma_kg) > 0 ? 'var(--status-danger)' : 'var(--ink-muted)' }}>
                          {formatKg(l.merma_kg)} merma ({l.merma_rate_pct}%)
                        </div>
                      </td>
                      <td>
                        <div className="stock-bar" title="Verde: disponible · Azul: reservado · Gris: vendido · Rojo: merma">
                          <div className="stock-bar-avail" style={{ width: `${pAvail}%` }} />
                          <div className="stock-bar-res" style={{ width: `${pRes}%` }} />
                          <div className="stock-bar-sold" style={{ width: `${pSold}%` }} />
                          <div className="stock-bar-merma" style={{ width: `${pMerma}%` }} />
                        </div>
                      </td>
                      {canManageInventory && (
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setMovementLot(l);
                              setMvType('MERMA');
                              setMvQty('25');
                              setMvReason('');
                            }}
                          >
                            <Plus size={14} />
                            Kardex
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <section>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ClipboardList size={20} color="var(--brand-primary)" />
              Kardex inmutable de movimientos (CG05N2)
            </h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha (Lima)</th>
                    <th>Lote</th>
                    <th>Cultivo</th>
                    <th>Tipo</th>
                    <th>Cantidad</th>
                    <th>Motivo</th>
                    <th>Responsable</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((mv) => (
                    <tr key={mv.id}>
                      <td className="mono" style={{ fontSize: '0.8rem' }}>{formatDateLima(mv.created_at)}</td>
                      <td className="mono" style={{ fontSize: '0.8rem' }}>{mv.lot_code}</td>
                      <td>{mv.product_name}</td>
                      <td>
                        <span
                          className={`badge ${
                            mv.movement_type === 'INGRESO' || mv.movement_type === 'LIBERACION'
                              ? 'badge-ok'
                              : mv.movement_type === 'MERMA'
                              ? 'badge-danger'
                              : 'badge-info'
                          }`}
                        >
                          {mv.movement_type}
                        </span>
                      </td>
                      <td className="mono"><strong>{formatKg(mv.quantity_kg)}</strong></td>
                      <td style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>{mv.reason}</td>
                      <td style={{ fontSize: '0.82rem' }}>{mv.performed_by_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal: Publicar nuevo producto + lote inicial */}
      {showPublishModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pub-modal-title">
          <div className="modal-card">
            <div className="modal-header">
              <h2 id="pub-modal-title" style={{ fontSize: '1.3rem' }}>Publicar cosecha agrícola y lote inicial</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPublishModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-stack" onSubmit={handlePublishProduct}>
              <div className="two-col">
                <div className="field-group">
                  <label className="field-label">Nombre del cultivo</label>
                  <input
                    className="input"
                    required
                    minLength={3}
                    value={newProd.name}
                    onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                    placeholder="Ej. Papa Peruanita Seleccionada"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Variedad</label>
                  <input
                    className="input"
                    required
                    minLength={2}
                    value={newProd.variety}
                    onChange={(e) => setNewProd({ ...newProd, variety: e.target.value })}
                    placeholder="Ej. Peruanita Nativa"
                  />
                </div>
              </div>

              <div className="three-col">
                <div className="field-group">
                  <label className="field-label">Categoría</label>
                  <select
                    className="select"
                    value={newProd.category_id}
                    onChange={(e) => setNewProd({ ...newProd, category_id: Number(e.target.value) })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label">Distrito origen</label>
                  <select
                    className="select"
                    value={newProd.district_id}
                    onChange={(e) => setNewProd({ ...newProd, district_id: Number(e.target.value) })}
                  >
                    {districts.filter((d) => d.is_producing_zone).map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label">Calidad</label>
                  <select
                    className="select"
                    value={newProd.quality_grade}
                    onChange={(e) => setNewProd({ ...newProd, quality_grade: e.target.value })}
                  >
                    <option value="EXTRA">Extra</option>
                    <option value="PRIMERA">Primera</option>
                    <option value="ORGANICA">Orgánica</option>
                    <option value="SEGUNDA">Segunda</option>
                  </select>
                </div>
              </div>

              <div className="three-col">
                <div className="field-group">
                  <label className="field-label">Precio venta (S//kg)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.10"
                    className="input mono"
                    required
                    value={newProd.price_per_kg_pen}
                    onChange={(e) => setNewProd({ ...newProd, price_per_kg_pen: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Costo prod. (S//kg)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    className="input mono"
                    required
                    value={newProd.production_cost_per_kg_pen}
                    onChange={(e) => setNewProd({ ...newProd, production_cost_per_kg_pen: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Lote inicial (kg)</label>
                  <input
                    type="number"
                    step="10"
                    min="10"
                    className="input mono"
                    required
                    value={newProd.initial_lot_kg}
                    onChange={(e) => setNewProd({ ...newProd, initial_lot_kg: e.target.value })}
                  />
                </div>
              </div>

              <div className="two-col">
                <div className="field-group">
                  <label className="field-label">Pedido mínimo (kg)</label>
                  <input
                    type="number"
                    step="5"
                    min="1"
                    className="input mono"
                    required
                    value={newProd.min_order_kg}
                    onChange={(e) => setNewProd({ ...newProd, min_order_kg: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Ubicación de almacén</label>
                  <input
                    className="input"
                    required
                    value={newProd.storage_location}
                    onChange={(e) => setNewProd({ ...newProd, storage_location: e.target.value })}
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label">Descripción comercial y empaque</label>
                <textarea
                  className="textarea"
                  rows={3}
                  required
                  minLength={10}
                  value={newProd.description}
                  onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                  placeholder="Detalla calibre, tipo de empaque (sacos 50 kg / jabas), fecha de disponibilidad..."
                />
              </div>

              <button type="submit" className="btn btn-primary">
                <PackagePlus size={17} />
                Publicar en catálogo ({products.length + 1})
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Registrar movimiento manual en Kardex (MERMA / INGRESO / AJUSTE) */}
      {movementLot && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mv-modal-title">
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2 id="mv-modal-title" style={{ fontSize: '1.25rem' }}>
                  Registrar movimiento Kardex — {movementLot.lot_code}
                </h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                  {movementLot.product_name} · Disponible actual: {formatKg(movementLot.available_kg)}
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMovementLot(null)}>
                <X size={18} />
              </button>
            </div>

            <form className="form-stack" onSubmit={handleRecordMovement}>
              <div className="two-col">
                <div className="field-group">
                  <label className="field-label">Tipo de movimiento</label>
                  <select
                    className="select"
                    value={mvType}
                    onChange={(e) => setMvType(e.target.value as 'MERMA' | 'INGRESO' | 'AJUSTE')}
                  >
                    <option value="MERMA">MERMA (pérdida poscosecha)</option>
                    <option value="INGRESO">INGRESO (reposición de cosecha)</option>
                    <option value="AJUSTE">AJUSTE (salida operativa)</option>
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label">Cantidad (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    className="input mono"
                    required
                    value={mvQty}
                    onChange={(e) => setMvQty(e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label">Justificación auditable</label>
                <input
                  className="input"
                  required
                  minLength={5}
                  value={mvReason}
                  onChange={(e) => setMvReason(e.target.value)}
                  placeholder="Ej. Descarte por humedad o daño mecánico durante selección"
                />
              </div>

              {mvType === 'MERMA' && (
                <div className="notice-box notice-warn">
                  <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                  <span>
                    La merma reducirá el stock disponible y quedará registrada permanentemente en los indicadores de
                    calidad y rentabilidad.
                  </span>
                </div>
              )}

              <button type="submit" className="btn btn-primary">
                Registrar en Kardex
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

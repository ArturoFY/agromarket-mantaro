import type {
  AnalyticsOverview,
  Category,
  DemandForecast,
  District,
  ForecastCropOption,
  InventoryLotDetail,
  InventoryMovement,
  LogisticsCalculationResponse,
  Market,
  Order,
  Product,
  ScenarioComparisonResponse,
  SimulationHistory,
  TokenResponse,
  UserPublic,
} from '../types/api';

const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Error ${res.status} al comunicarse con el servidor.`;
    try {
      const errBody = await res.json();
      if (typeof errBody.detail === 'string') {
        message = errBody.detail;
      } else if (Array.isArray(errBody.detail) && errBody.detail[0]?.msg) {
        message = errBody.detail.map((d: { msg: string }) => d.msg).join(' · ');
      }
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(message, res.status);
  }

  return res.json() as Promise<T>;
}

export const api = {
  // Autenticación
  login: (email: string, password: string) =>
    request<TokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    role: 'PRODUCTOR' | 'COMPRADOR';
    phone?: string;
    organization_name?: string;
    district_id?: number;
    privacy_consent_accepted: boolean;
  }) =>
    request<TokenResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: (token: string) => request<UserPublic>('/auth/me', {}, token),

  // Referencias Valle del Mantaro
  getDistricts: (producingOnly = false) =>
    request<District[]>(`/reference/districts?producing_only=${producingOnly}`),
  getMarkets: () => request<Market[]>('/reference/markets'),
  getCategories: () => request<Category[]>('/reference/categories'),

  // OE01 Productos
  getProducts: (params?: {
    search?: string;
    category_id?: number;
    district_id?: number;
    quality_grade?: string;
    only_available?: boolean;
  }) => {
    const sp = new URLSearchParams();
    if (params?.search) sp.set('search', params.search);
    if (params?.category_id) sp.set('category_id', String(params.category_id));
    if (params?.district_id) sp.set('district_id', String(params.district_id));
    if (params?.quality_grade) sp.set('quality_grade', params.quality_grade);
    if (params?.only_available) sp.set('only_available', 'true');
    const qs = sp.toString();
    return request<Product[]>(`/products${qs ? `?${qs}` : ''}`);
  },

  createProduct: (payload: Record<string, unknown>, token: string) =>
    request<Product>(
      '/products',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // OE02 Inventario y Pedidos
  getLots: (token: string, mineOnly = false) =>
    request<InventoryLotDetail[]>(`/inventory/lots?mine_only=${mineOnly}`, {}, token),

  createLot: (payload: Record<string, unknown>, token: string) =>
    request<InventoryLotDetail>(
      '/inventory/lots',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  recordMovement: (
    lotId: number,
    payload: { movement_type: 'INGRESO' | 'MERMA' | 'AJUSTE'; quantity_kg: number; reason: string },
    token: string
  ) =>
    request<InventoryLotDetail>(
      `/inventory/lots/${lotId}/movements`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getMovements: (token: string, limit = 40) =>
    request<InventoryMovement[]>(`/inventory/movements?limit=${limit}`, {}, token),

  getOrders: (token: string) => request<Order[]>('/orders', {}, token),

  createOrder: (
    payload: {
      items: { lot_id: number; quantity_kg: number }[];
      destination_market_id?: number;
      delivery_address: string;
      notes?: string;
    },
    token: string
  ) =>
    request<Order>('/orders', { method: 'POST', body: JSON.stringify(payload) }, token),

  updateOrderStatus: (
    orderId: number,
    status: string,
    token: string,
    reason?: string
  ) =>
    request<Order>(
      `/orders/${orderId}/status`,
      { method: 'PATCH', body: JSON.stringify({ status, reason }) },
      token
    ),

  // OE03 Logística y Rentabilidad
  calculateLogistics: (payload: Record<string, unknown>, token?: string | null) =>
    request<LogisticsCalculationResponse>(
      '/logistics/calculate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  compareScenarios: (payload: Record<string, unknown>) =>
    request<ScenarioComparisonResponse>('/logistics/compare-scenarios', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSimulations: (limit = 15) =>
    request<SimulationHistory[]>(`/logistics/simulations?limit=${limit}`),

  // OE04 Analítica y Demanda
  getAnalyticsOverview: () => request<AnalyticsOverview>('/analytics/overview'),
  getForecastCrops: () => request<ForecastCropOption[]>('/analytics/crops'),
  getDemandForecast: (cropName: string, horizonMonths = 4) =>
    request<DemandForecast>(
      `/analytics/demand-forecast?crop_name=${encodeURIComponent(cropName)}&horizon_months=${horizonMonths}`
    ),

  exportOrdersCsv: async (token: string) => {
    const res = await fetch(`${API_BASE}/analytics/export/orders.csv`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new ApiError('No tiene permisos para exportar el CSV.', res.status);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agromarket_mantaro_pedidos.csv';
    a.click();
    URL.revokeObjectURL(url);
  },
};

export function formatPen(value: string | number): string {
  const num = typeof value === 'string' ? Number(value) : value;
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatKg(value: string | number): string {
  const num = typeof value === 'string' ? Number(value) : value;
  return `${new Intl.NumberFormat('es-PE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0)} kg`;
}

export function formatDateLima(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

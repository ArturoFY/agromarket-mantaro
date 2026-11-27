import { useEffect, useState } from 'react';
import {
  BarChart3,
  Calculator,
  ClipboardList,
  LogIn,
  LogOut,
  Sprout,
  Store,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { LogisticsPage } from './pages/LogisticsPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { OperationsPage } from './pages/OperationsPage';
import { api } from './services/api';
import type { Category, District, Market, Product, TokenResponse, UserPublic } from './types/api';

type ActiveTab = 'market' | 'operations' | 'logistics' | 'analytics';

const STORAGE_TOKEN_KEY = 'agromarket_mantaro_token';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('market');
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(STORAGE_TOKEN_KEY));
  const [user, setUser] = useState<UserPublic | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [districts, setDistricts] = useState<District[]>([]);
  const [markets, setMarkets] = useState<Market[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [logisticsProduct, setLogisticsProduct] = useState<Product | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Cargar datos maestros del Valle del Mantaro
  useEffect(() => {
    Promise.all([api.getDistricts(false), api.getMarkets(), api.getCategories()])
      .then(([d, m, c]) => {
        setDistricts(d);
        setMarkets(m);
        setCategories(c);
      })
      .catch(() => {});
  }, []);

  // Restaurar sesión si existe JWT almacenado
  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }
    api
      .me(token)
      .then(setUser)
      .catch(() => {
        localStorage.removeItem(STORAGE_TOKEN_KEY);
        setToken(null);
        setUser(null);
      });
  }, [token]);

  const handleAuthSuccess = (auth: TokenResponse) => {
    localStorage.setItem(STORAGE_TOKEN_KEY, auth.access_token);
    setToken(auth.access_token);
    setUser(auth.user);
    setShowAuthModal(false);
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  const handleJumpToLogistics = (product: Product) => {
    setLogisticsProduct(product);
    setActiveTab('logistics');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>

      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="brand-lockup"
            onClick={() => setActiveTab('market')}
            aria-label="Ir al inicio de AgroMarket Mantaro"
          >
            <div className="brand-mark">
              <Sprout size={21} />
            </div>
            <div>
              <div className="brand-title">AgroMarket Mantaro</div>
              <div className="brand-subtitle">Comercialización y Logística · Junín, Perú</div>
            </div>
          </button>

          <nav className="main-nav" aria-label="Módulos del sistema">
            <button
              type="button"
              id="nav-market"
              className={`nav-btn ${activeTab === 'market' ? 'active' : ''}`}
              onClick={() => setActiveTab('market')}
            >
              <Store size={16} />
              Mercado
            </button>
            <button
              type="button"
              id="nav-operations"
              className={`nav-btn ${activeTab === 'operations' ? 'active' : ''}`}
              onClick={() => setActiveTab('operations')}
            >
              <ClipboardList size={16} />
              Inventarios y Pedidos
            </button>
            <button
              type="button"
              id="nav-logistics"
              className={`nav-btn ${activeTab === 'logistics' ? 'active' : ''}`}
              onClick={() => setActiveTab('logistics')}
            >
              <Calculator size={16} />
              Logística y Rentabilidad
            </button>
            <button
              type="button"
              id="nav-analytics"
              className={`nav-btn ${activeTab === 'analytics' ? 'active' : ''}`}
              onClick={() => setActiveTab('analytics')}
            >
              <BarChart3 size={16} />
              Analítica y Demanda
            </button>
          </nav>

          <div className="header-actions">
            {user ? (
              <>
                <div className="user-chip">
                  <span style={{ fontWeight: 600 }}>{user.full_name.split(' ')[0]}</span>
                  <span className="role-tag">{user.role}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleLogout}
                  title="Cerrar sesión"
                >
                  <LogOut size={16} />
                  Salir
                </button>
              </>
            ) : (
              <button
                type="button"
                id="btn-open-auth"
                className="btn btn-primary btn-sm"
                onClick={() => setShowAuthModal(true)}
              >
                <LogIn size={16} />
                Ingresar
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="contenido-principal" className="page-shell">
        {activeTab === 'market' && (
          <MarketplacePage
            key={`mkt-${refreshTick}`}
            districts={districts}
            markets={markets}
            categories={categories}
            user={user}
            token={token}
            onRequireAuth={() => setShowAuthModal(true)}
            onGoToLogistics={handleJumpToLogistics}
            onOrderCreated={() => setRefreshTick((n) => n + 1)}
          />
        )}

        {activeTab === 'operations' && (
          <OperationsPage
            user={user}
            token={token}
            districts={districts}
            categories={categories}
            onRequireAuth={() => setShowAuthModal(true)}
            onDataChanged={() => setRefreshTick((n) => n + 1)}
          />
        )}

        {activeTab === 'logistics' && (
          <LogisticsPage
            districts={districts}
            markets={markets}
            token={token}
            preselectedProduct={logisticsProduct}
          />
        )}

        {activeTab === 'analytics' && <AnalyticsPage key={`ana-${refreshTick}`} user={user} token={token} />}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <strong>AgroMarket Mantaro</strong> — Reto Agroconecta Mantaro · Track 2: Integración de Sistemas
          </div>
          <div>
            Valle del Mantaro, Junín, Perú · Moneda: PEN (S/) · Unidad: kg · Zona horaria: America/Lima · Protección de
            datos Ley N° 29733
          </div>
        </div>
      </footer>

      {showAuthModal && (
        <AuthModal
          districts={districts}
          onClose={() => setShowAuthModal(false)}
          onSuccess={handleAuthSuccess}
        />
      )}
    </>
  );
}

export default App;

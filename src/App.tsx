import { useEffect, useState } from 'react';
import { ShoppingCart } from 'lucide-react';
import {
  ActivePage,
  CartItem,
  CustomerOrder,
  CustomerProfile,
  Product,
  ProductCategory,
} from './types';
import { INDIAN_CITIES, INITIAL_ORDERS, STORE_PRODUCTS } from './data/catalog';
import { StorefrontView } from './components/StorefrontView';
import { ShopView } from './components/ShopView';
import { CategoriesView } from './components/CategoriesView';
import { OrdersView } from './components/OrdersView';
import { AccountView } from './components/AccountView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { ProductDrawer } from './components/ProductDrawer';
import { BagDrawer, CheckoutFormData } from './components/BagDrawer';
import { SearchBar } from './components/SearchBar';
import { createOrder, fetchOrders, fetchProducts } from './lib/api';

const CART_STORAGE_KEY = 'kernelkart_bag_v1';
const ORDERS_STORAGE_KEY = 'kernelkart_orders_v1';
const PROFILE_STORAGE_KEY = 'kernelkart_profile_v1';

const DEFAULT_PROFILE: CustomerProfile = {
  fullName: '',
  email: '',
  phone: '',
  defaultCity: INDIAN_CITIES[0],
  defaultPinCode: '',
  defaultAddress: '',
  defaultPayment: 'COD',
  gstin: '',
};

function loadStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadStoredOrders(): CustomerOrder[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return INITIAL_ORDERS;
    const parsed = JSON.parse(raw) as CustomerOrder[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_ORDERS;
  } catch {
    return INITIAL_ORDERS;
  }
}

function loadStoredProfile(): CustomerProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<CustomerProfile>;
    return { ...DEFAULT_PROFILE, ...parsed, defaultPayment: 'COD' };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function getPageFromHash(): ActivePage {
  const hash = window.location.hash.toLowerCase();
  if (hash === '#/admin' || hash === '#admin') return 'admin';
  if (hash === '#/shop') return 'shop';
  if (hash === '#/categories') return 'categories';
  if (hash === '#/orders') return 'orders';
  if (hash === '#/account') return 'account';
  return 'home';
}

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>(() => getPageFromHash());
  const [shopCategory, setShopCategory] = useState<ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<Product[]>(STORE_PRODUCTS);
  const [cart, setCart] = useState<CartItem[]>(() => loadStoredCart());
  const [orders, setOrders] = useState<CustomerOrder[]>(() => loadStoredOrders());
  const [profile, setProfile] = useState<CustomerProfile>(() => loadStoredProfile());
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  // Hydrate catalog from /api/products (keeps bundled catalog as instant fallback)
  useEffect(() => {
    const controller = new AbortController();
    fetchProducts(controller.signal)
      .then((liveProducts) => {
        if (!controller.signal.aborted && liveProducts.length > 0) {
          setProducts(liveProducts);
        }
      })
      .catch(() => {
        // Keep initial storefront catalog if API is temporarily unreachable
      });
    return () => controller.abort();
  }, []);

  // Merge server orders into state (server status wins for matching IDs)
  const mergeServerOrders = (serverOrders: CustomerOrder[]) => {
    if (serverOrders.length === 0) return;
    setOrders((prev) => {
      const serverById = new Map(serverOrders.map((order) => [order.id, order]));
      const updatedLocal = prev.map((local) => {
        const remote = serverById.get(local.id);
        if (!remote) return local;
        serverById.delete(local.id);
        return {
          ...local,
          status: remote.status,
          totalAmount: remote.totalAmount || local.totalAmount,
          subtotal: remote.subtotal || local.subtotal,
          dispatchHub: remote.dispatchHub || local.dispatchHub,
          estimatedDelivery: remote.estimatedDelivery || local.estimatedDelivery,
        };
      });
      const newRemote = Array.from(serverById.values());
      return [...newRemote, ...updatedLocal];
    });
  };

  // Initial sync of placed orders from /api/orders
  useEffect(() => {
    const controller = new AbortController();
    fetchOrders(controller.signal)
      .then((serverOrders) => {
        if (!controller.signal.aborted) {
          mergeServerOrders(serverOrders);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  // Poll /api/orders while any order is still awaiting confirmation
  const hasPendingOrders = orders.some((order) => order.status === 'Order Placed');
  useEffect(() => {
    if (!hasPendingOrders) return;
    const timer = window.setInterval(() => {
      fetchOrders()
        .then(mergeServerOrders)
        .catch(() => undefined);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [hasPendingOrders]);

  // Sync URL hash navigation cleanly (including separate #/admin route)
  useEffect(() => {
    const onHashChange = () => setActivePage(getPageFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (page: ActivePage) => {
    setActivePage(page);
    window.location.hash = page === 'home' ? '' : `#/${page}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // ignore storage quota errors
    }
  }, [orders]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage quota errors
    }
  }, [profile]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = (product: Product, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + quantity) }
            : i
        );
      }
      return [...prev, { product, quantity }];
    });
  };

  const handleBuyNow = (product: Product, quantity = 1) => {
    handleAddToCart(product, quantity);
    setCartOpen(true);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.min(item.product.stock, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handlePlaceOrder = async (form: CheckoutFormData): Promise<CustomerOrder> => {
    const order = await createOrder({
      items: cart.map(({ product, quantity }) => ({
        productId: product.id,
        quantity,
      })),
      customerName: form.customerName,
      customerEmail: form.customerEmail,
      phone: form.phone,
      address: form.address,
      city: form.city,
      pinCode: form.pinCode,
      gstin: form.gstin,
      paymentMethod: form.paymentMethod,
    });

    setOrders((prev) => [order, ...prev.filter((existing) => existing.id !== order.id)]);
    setCart([]);
    return order;
  };

  const openShopWithCategory = (category: ProductCategory = 'All') => {
    setShopCategory(category);
    navigate('shop');
  };

  const handleSearchSubmit = (query: string) => {
    setSearchQuery(query);
    setShopCategory('All');
    navigate('shop');
  };

  // Dedicated standalone layout for protected Admin/Developer interface
  if (activePage === 'admin') {
    return (
      <div className="min-h-screen bg-[#F8F9FB] text-[#0F172A]">
        <main className="max-w-[1280px] w-full mx-auto px-6 pt-8">
          <AdminConsoleView onReturnToStore={() => navigate('home')} />
        </main>
      </div>
    );
  }

  const navItems: Array<{ id: ActivePage; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'shop', label: 'Shop' },
    { id: 'categories', label: 'Categories' },
    { id: 'orders', label: 'My Orders' },
    { id: 'account', label: 'Account' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#0F172A]">
      {/* Clean Customer Navigation: Home, Shop, Categories, My Orders, Account + Cart */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-4 lg:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="text-lg font-semibold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
          >
            KernelKart
          </button>

          {/* Zone 2: Navigation links */}
          <nav className="hidden md:flex items-center gap-5 lg:gap-7" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                  activePage === item.id
                    ? 'text-slate-900 border-[#2563EB]'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Search Bar (desktop) & Cart Action */}
          <div className="flex items-center gap-3 shrink-0">
            <SearchBar
              products={products}
              value={searchQuery}
              onChange={setSearchQuery}
              onSelectProduct={setSelectedProduct}
              onSubmitSearch={handleSearchSubmit}
              className="hidden lg:block w-56 xl:w-64"
            />
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-[#2563EB] rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Cart ({cartCount})
            </button>
          </div>
        </div>

        {/* Tablet & Mobile Product Search Bar */}
        <div className="lg:hidden border-t border-slate-100 px-4 sm:px-6 py-2 bg-white">
          <SearchBar
            products={products}
            value={searchQuery}
            onChange={setSearchQuery}
            onSelectProduct={setSelectedProduct}
            onSubmitSearch={handleSearchSubmit}
            className="w-full"
          />
        </div>

        {/* Mobile Navigation */}
        <nav
          className="md:hidden border-t border-slate-100 px-4 flex items-center gap-5 overflow-x-auto h-11"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 border-b-2 ${
                activePage === item.id
                  ? 'text-slate-900 border-[#2563EB]'
                  : 'text-slate-600 border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 pt-8">
        {activePage === 'home' && (
          <StorefrontView
            products={products}
            onAddToCart={(product) => handleAddToCart(product, 1)}
            onSelectProduct={setSelectedProduct}
            onOpenShop={openShopWithCategory}
          />
        )}

        {activePage === 'shop' && (
          <ShopView
            products={products}
            initialCategory={shopCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onCategoryChange={setShopCategory}
            onAddToCart={(product) => handleAddToCart(product, 1)}
            onSelectProduct={setSelectedProduct}
          />
        )}

        {activePage === 'categories' && (
          <CategoriesView
            products={products}
            onOpenCategory={(cat) => openShopWithCategory(cat)}
          />
        )}

        {activePage === 'orders' && (
          <OrdersView orders={orders} onShopNow={() => openShopWithCategory('All')} />
        )}

        {activePage === 'account' && (
          <AccountView
            profile={profile}
            orderCount={orders.length}
            onSaveProfile={setProfile}
            onOpenOrders={() => navigate('orders')}
            onOpenAdmin={() => navigate('admin')}
          />
        )}
      </main>

      {/* Clean Customer Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-900 font-display">KernelKart</div>
            <div>Technology That Moves You Forward · Cash on Delivery across India.</div>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button type="button" onClick={() => navigate('shop')} className="hover:text-slate-900 transition-colors">
              Shop
            </button>
            <button type="button" onClick={() => navigate('categories')} className="hover:text-slate-900 transition-colors">
              Categories
            </button>
            <button type="button" onClick={() => navigate('orders')} className="hover:text-slate-900 transition-colors">
              My Orders
            </button>
            <button type="button" onClick={() => navigate('account')} className="hover:text-slate-900 transition-colors">
              Account
            </button>
            <span className="text-slate-400">INR (Incl. GST) · © 2026 KernelKart</span>
          </div>
        </div>
      </footer>

      {/* Product Detail Drawer */}
      <ProductDrawer
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      {/* Cart & Checkout Drawer */}
      <BagDrawer
        isOpen={cartOpen}
        items={cart}
        defaultProfile={profile}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onPlaceOrder={handlePlaceOrder}
        onViewOrders={() => navigate('orders')}
      />
    </div>
  );
}

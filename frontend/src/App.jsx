import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  ShoppingCart,
  Sun,
  Moon,
  Search,
  LogOut,
  Package,
  ShieldCheck,
  Trash2,
  Edit3,
  X,
  CreditCard,
  Sparkles,
} from 'lucide-react';

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=60';

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('ecom_theme') || 'dark');
  const [apiBase, setApiBase] = useState(() => localStorage.getItem('ecom_api_base') || 'http://localhost:8081');
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('ecom_user') || 'null'));
  const [view, setView] = useState('shop');

  const [products, setProducts] = useState([]);
  const [backendCategories, setBackendCategories] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [cartItems, setCartItems] = useState([]);
  const [orders, setOrders] = useState([]);

  const [cartOpen, setCartOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState('login');
  const [toast, setToast] = useState(null);

  // Razorpay Demo Modal state (used when backend has placeholder keys)
  const [demoPayment, setDemoPayment] = useState(null);
  const [demoMethod, setDemoMethod] = useState('UPI');
  const [paying, setPaying] = useState(false);

  // Auth forms
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [regForm, setRegForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    country: '',
    zipcode: '',
  });

  // Admin product form
  const [editId, setEditId] = useState(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    category: '',
    price: '',
    stockQuantity: '',
    imageUrl: '',
    description: '',
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ecom_theme', theme);
  }, [theme]);

  useEffect(() => {
    loadProducts();
  }, [apiBase]);

  useEffect(() => {
    if (user) {
      loadCart();
    } else {
      setCartItems([]);
      setOrders([]);
    }
  }, [user, apiBase]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  const apiFetch = async (path, options = {}) => {
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (user?.id) {
      headers['X-User-ID'] = String(user.id);
    }

    let res;
    try {
      res = await fetch(`${apiBase}${path}`, {
        ...options,
        headers,
        mode: 'cors',
      });
    } catch {
      throw new Error(`Backend unreachable at ${apiBase}. Make sure Spring Boot is running.`);
    }

    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) {
      const msg = typeof data === 'object' && data?.message ? data.message : data || `Error (${res.status})`;
      throw new Error(msg);
    }
    return data;
  };

  const loadProducts = async () => {
    try {
      const [prods, cats] = await Promise.all([
        apiFetch('/api/products'),
        apiFetch('/api/products/categories').catch(() => []),
      ]);
      setProducts(prods);
      setBackendCategories(Array.isArray(cats) ? cats : []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSelectCategory = async (cat) => {
    setSelectedCategory(cat);
    setSearchQuery('');
    try {
      if (cat === 'All') {
        const data = await apiFetch('/api/products');
        setProducts(data);
      } else {
        const data = await apiFetch(`/api/products/category/${encodeURIComponent(cat)}`);
        setProducts(data);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    try {
      if (!searchQuery.trim()) {
        await loadProducts();
        return;
      }
      const data = await apiFetch(`/api/products/search?keyWord=${encodeURIComponent(searchQuery.trim())}`);
      setProducts(data);
      setSelectedCategory('All');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const loadCart = async () => {
    if (!user) return;
    try {
      const data = await apiFetch('/api/cart');
      setCartItems(data);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const loadOrders = async () => {
    if (!user) return;
    try {
      const data = await apiFetch('/api/order');
      setOrders(data);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const categories = useMemo(() => {
    const fromProducts = products.map((p) => p.category || 'General');
    return ['All', ...new Set([...backendCategories, ...fromProducts])];
  }, [backendCategories, products]);

  const filteredProducts = products;

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0),
    [cartItems]
  );

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + Number(item.price || 0), 0),
    [cartItems]
  );

  const handleAddToCart = async (productId) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('Please login to add items to your cart', 'error');
      return;
    }
    try {
      await apiFetch('/api/cart', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity: 1 }),
      });
      showToast('Added to cart');
      await loadCart();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRemoveFromCart = async (productId) => {
    try {
      await apiFetch(`/api/cart/item/${productId}`, { method: 'DELETE' });
      showToast('Item removed');
      await loadCart();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  /* ---------------- RAZORPAY CHECKOUT ---------------- */
  const handleRazorpayCheckout = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!cartItems.length) {
      showToast('Your cart is empty', 'error');
      return;
    }

    setPaying(true);
    try {
      const paymentOrder = await apiFetch('/api/payment/create-order', { method: 'POST' });

      if (paymentOrder.demoMode) {
        setCartOpen(false);
        setDemoPayment(paymentOrder);
        setPaying(false);
        return;
      }

      if (!window.Razorpay) {
        throw new Error('Razorpay SDK failed to load. Check your internet connection.');
      }

      const options = {
        key: paymentOrder.keyId,
        amount: paymentOrder.amountInPaise,
        currency: paymentOrder.currency,
        name: 'EcomStore',
        description: 'Order Payment',
        order_id: paymentOrder.razorpayOrderId,
        prefill: {
          name: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
          email: user.email || '',
          contact: user.number || '',
        },
        theme: { color: '#6366f1' },
        handler: async (response) => {
          try {
            const order = await apiFetch('/api/payment/verify', {
              method: 'POST',
              body: JSON.stringify({
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
                demoMode: false,
              }),
            });
            showToast(`Payment successful! Order #${order.id} confirmed.`);
            setCartOpen(false);
            await loadCart();
            await loadProducts();
          } catch (err) {
            showToast(err.message || 'Payment verification failed', 'error');
          }
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp) => {
        showToast(resp.error?.description || 'Payment failed', 'error');
      });
      rzp.open();
    } catch (err) {
      showToast(err.message || 'Could not initiate payment', 'error');
    } finally {
      setPaying(false);
    }
  };

  const confirmDemoPayment = async () => {
    if (!demoPayment) return;
    setPaying(true);
    try {
      const order = await apiFetch('/api/payment/verify', {
        method: 'POST',
        body: JSON.stringify({
          razorpayOrderId: demoPayment.razorpayOrderId,
          razorpayPaymentId: `pay_demo_${Date.now()}`,
          razorpaySignature: 'demo_signature',
          demoMode: true,
        }),
      });
      setDemoPayment(null);
      setCartOpen(false);
      showToast(`Razorpay Test Payment (${demoMethod}) successful! Order #${order.id} placed.`);
      await loadCart();
      await loadProducts();
    } catch (err) {
      showToast(err.message || 'Payment failed', 'error');
    } finally {
      setPaying(false);
    }
  };

  /* ---------------- AUTH ---------------- */
  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/user/login', {
        method: 'POST',
        body: JSON.stringify(loginForm),
      });
      setUser(res.user);
      localStorage.setItem('ecom_user', JSON.stringify(res.user));
      setAuthModalOpen(false);
      showToast('Welcome back!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/user', {
        method: 'POST',
        body: JSON.stringify({
          firstName: regForm.firstName,
          lastName: regForm.lastName,
          email: regForm.email,
          password: regForm.password,
          phone: regForm.phone,
          address: {
            street: regForm.street,
            city: regForm.city,
            state: regForm.state,
            country: regForm.country,
            zipcode: regForm.zipcode,
          },
        }),
      });
      showToast('Account created! Please login.');
      setAuthTab('login');
      setLoginForm({ ...loginForm, email: regForm.email });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('ecom_user');
    setView('shop');
    showToast('Logged out');
  };

  /* ---------------- ADMIN ---------------- */
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const payload = {
      name: prodForm.name.trim(),
      category: prodForm.category.trim(),
      price: Number(prodForm.price),
      stockQuantity: Number(prodForm.stockQuantity),
      imageUrl: prodForm.imageUrl.trim(),
      description: prodForm.description.trim(),
    };
    try {
      if (editId) {
        await apiFetch(`/api/products/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Product updated');
      } else {
        await apiFetch('/api/products', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Product created');
      }
      resetProdForm();
      await loadProducts();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleEditProduct = (p) => {
    setEditId(p.id);
    setProdForm({
      name: p.name || '',
      category: p.category || '',
      price: p.price ?? '',
      stockQuantity: p.stockQuantity ?? '',
      imageUrl: p.imageUrl || '',
      description: p.description || '',
    });
  };

  const handleDeleteProduct = async (id) => {
    try {
      await apiFetch(`/api/products/${id}`, { method: 'DELETE' });
      showToast('Product deleted');
      await loadProducts();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const resetProdForm = () => {
    setEditId(null);
    setProdForm({ name: '', category: '', price: '', stockQuantity: '', imageUrl: '', description: '' });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* NAVBAR */}
      <header className="navbar">
        <div className="container nav-inner">
          <div className="brand" onClick={() => setView('shop')}>
            <div className="brand-icon">
              <ShoppingBag size={18} />
            </div>
            <span>EcomStore</span>
          </div>

          <form className="search-wrap" onSubmit={handleSearch}>
            <Search size={16} className="search-icon" />
            <input
              type="search"
              placeholder="Search products or categories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Search
            </button>
          </form>

          <nav className="nav-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => setView('shop')}>
              Shop
            </button>
            {user && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setView('orders');
                  loadOrders();
                }}
              >
                <Package size={15} /> Orders
              </button>
            )}
            {user?.role === 'ADMIN' && (
              <button className="btn btn-ghost btn-sm" onClick={() => setView('admin')}>
                <ShieldCheck size={15} /> Admin
              </button>
            )}

            <button
              className="btn btn-outline btn-sm"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title="Toggle Light / Dark Mode"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <button className="btn btn-outline btn-sm" onClick={() => setCartOpen(true)}>
              <ShoppingCart size={16} />
              Cart <span className="badge">{cartCount}</span>
            </button>

            {user ? (
              <div className="user-chip">
                <span>
                  {user.firstName || 'User'} ({user.role})
                </span>
                <button className="btn btn-ghost btn-xs" onClick={handleLogout} title="Logout">
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={() => setAuthModalOpen(true)}>
                Login
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* MAIN */}
      <main className="container main-content">
        {/* SHOP VIEW */}
        {view === 'shop' && (
          <section>
            <div className="hero">
              <div>
                <div className="hero-tag">
                  <Sparkles size={14} /> React + Spring Boot + Razorpay
                </div>
                <h1>Shop Smarter, Pay Seamlessly</h1>
                <p className="muted">
                  Modern storefront with instant search, live cart, light/dark themes, and Razorpay checkout.
                </p>
              </div>
            </div>

            {/* TOP RESPONSIVE CATEGORY BAR */}
            <div className="category-bar">
              <div className="category-pills">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    className={`pill ${selectedCategory === cat ? 'active' : ''}`}
                    onClick={() => handleSelectCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <span className="muted">{filteredProducts.length} items</span>
            </div>

            <div className="section-header">
              <h2>{selectedCategory === 'All' ? 'Featured Products' : selectedCategory}</h2>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="card muted">No products available.</div>
            ) : (
              <div className="products-grid">
                {filteredProducts.map((p) => {
                  const stock = p.stockQuantity ?? p.stock ?? 0;
                  const out = stock <= 0;
                  return (
                    <article key={p.id} className="card product-card">
                      <div className="product-img-wrap">
                        <img
                          className="product-img"
                          src={p.imageUrl || FALLBACK_IMG}
                          alt={p.name}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_IMG;
                          }}
                        />
                        <span className="stock-pill">{out ? 'Out of stock' : `${stock} left`}</span>
                      </div>
                      <div className="product-body">
                        <span className="product-cat">{p.category || 'General'}</span>
                        <h3>{p.name}</h3>
                        <p className="product-desc">{p.description}</p>
                        <div className="product-footer">
                          <span className="price">₹{Number(p.price || 0).toFixed(2)}</span>
                          <button
                            className="btn btn-primary btn-sm"
                            disabled={out}
                            onClick={() => handleAddToCart(p.id)}
                          >
                            {out ? 'Sold Out' : 'Add to Cart'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ORDERS VIEW */}
        {view === 'orders' && (
          <section>
            <div className="section-header">
              <div>
                <h1>My Orders</h1>
                <p className="muted">Track your placed orders and payment totals.</p>
              </div>
              <button className="btn btn-outline btn-sm" onClick={loadOrders}>
                Refresh
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="card muted">No orders placed yet.</div>
            ) : (
              <div className="orders-list">
                {orders.map((o) => (
                  <div key={o.id} className="card">
                    <div className="order-card-head">
                      <div>
                        <strong>Order #{o.id}</strong>
                        <div className="muted">
                          {o.createdAt ? new Date(o.createdAt).toLocaleString() : ''}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="status-badge">{o.status}</span>
                        <strong>₹{Number(o.totalAmount || 0).toFixed(2)}</strong>
                      </div>
                    </div>
                    {(o.items || []).map((it) => (
                      <div key={it.id} className="order-item-row">
                        <span>
                          {it.productName} × {it.quantity}
                        </span>
                        <span>₹{Number(it.subTotal || 0).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ADMIN VIEW */}
        {view === 'admin' && user?.role === 'ADMIN' && (
          <section>
            <div className="section-header">
              <div>
                <h1>Admin Product Manager</h1>
                <p className="muted">Create, edit, or delete catalog products.</p>
              </div>
            </div>

            <div className="admin-layout">
              <form className="card" onSubmit={handleSaveProduct}>
                <h3 style={{ marginBottom: 14 }}>{editId ? `Edit Product #${editId}` : 'Add New Product'}</h3>
                <label>
                  Name
                  <input
                    required
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  />
                </label>
                <label>
                  Category
                  <input
                    required
                    value={prodForm.category}
                    onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                  />
                </label>
                <div className="row-2">
                  <label>
                    Price (₹)
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={prodForm.price}
                      onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    />
                  </label>
                  <label>
                    Stock
                    <input
                      type="number"
                      min="0"
                      required
                      value={prodForm.stockQuantity}
                      onChange={(e) => setProdForm({ ...prodForm, stockQuantity: e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  Image URL
                  <input
                    type="url"
                    value={prodForm.imageUrl}
                    onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })}
                  />
                </label>
                <label>
                  Description
                  <textarea
                    rows="3"
                    value={prodForm.description}
                    onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  />
                </label>
                <div className="form-actions">
                  <button type="submit" className="btn btn-primary">
                    Save Product
                  </button>
                  {editId && (
                    <button type="button" className="btn btn-ghost" onClick={resetProdForm}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="card">
                <h3>Catalog ({products.length})</h3>
                <div className="admin-list">
                  {products.map((p) => (
                    <div key={p.id} className="admin-row">
                      <div>
                        <strong>{p.name}</strong>
                        <div className="muted">
                          {p.category} • ₹{Number(p.price || 0).toFixed(2)} • Stock: {p.stockQuantity ?? 0}
                        </div>
                      </div>
                      <div className="form-actions">
                        <button className="btn btn-outline btn-xs" onClick={() => handleEditProduct(p)}>
                          <Edit3 size={13} /> Edit
                        </button>
                        <button className="btn btn-danger btn-xs" onClick={() => handleDeleteProduct(p.id)}>
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* CART DRAWER */}
      {cartOpen && (
        <>
          <div className="overlay" onClick={() => setCartOpen(false)} />
          <aside className="drawer">
            <div className="drawer-header">
              <h2>Your Cart ({cartCount})</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setCartOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="drawer-body">
              {cartItems.length === 0 ? (
                <p className="muted">Your cart is empty.</p>
              ) : (
                cartItems.map((item) => (
                  <div key={item.id} className="cart-item">
                    <img
                      src={item.product?.imageUrl || FALLBACK_IMG}
                      alt=""
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_IMG;
                      }}
                    />
                    <div className="cart-item-info">
                      <strong>{item.product?.name || 'Product'}</strong>
                      <div className="muted">
                        Qty: {item.quantity} • ₹{Number(item.price || 0).toFixed(2)}
                      </div>
                    </div>
                    <button
                      className="btn btn-danger btn-xs"
                      onClick={() => handleRemoveFromCart(item.product?.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
            <div className="drawer-footer">
              <div className="cart-total-row">
                <span>Total</span>
                <strong>₹{cartTotal.toFixed(2)}</strong>
              </div>
              <button
                className="btn btn-primary btn-full"
                disabled={!cartItems.length || paying}
                onClick={handleRazorpayCheckout}
              >
                <CreditCard size={16} />
                {paying ? 'Processing...' : 'Pay with Razorpay'}
              </button>
            </div>
          </aside>
        </>
      )}

      {/* RAZORPAY TEST / DEMO MODAL */}
      {demoPayment && (
        <div className="modal">
          <div className="modal-backdrop" onClick={() => setDemoPayment(null)} />
          <div className="modal-card card">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CreditCard size={18} color="#3b82f6" />
                <h3>Razorpay Checkout</h3>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setDemoPayment(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="rzp-banner">
              <div style={{ fontSize: '0.8rem', opacity: 0.85 }}>
                EcomStore • {demoPayment.razorpayOrderId}
              </div>
              <div style={{ fontSize: '1.7rem', fontWeight: 800, marginTop: 4 }}>
                ₹{Number(demoPayment.amount).toFixed(2)}
              </div>
              <div style={{ fontSize: '0.75rem', opacity: 0.8, marginTop: 4 }}>
                Test Mode (Add live keys in application.properties for Razorpay gateway)
              </div>
            </div>

            <div className="rzp-methods">
              {['UPI', 'Card', 'Netbanking'].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`rzp-method ${demoMethod === m ? 'active' : ''}`}
                  onClick={() => setDemoMethod(m)}
                >
                  {m}
                </button>
              ))}
            </div>

            {demoMethod === 'UPI' && (
              <label>
                UPI ID / QR
                <input type="text" defaultValue="success@razorpay" placeholder="yourname@upi" />
              </label>
            )}
            {demoMethod === 'Card' && (
              <>
                <label>
                  Card Number
                  <input type="text" defaultValue="4111 1111 1111 1111" />
                </label>
                <div className="row-2">
                  <label>
                    Expiry
                    <input type="text" defaultValue="12/28" />
                  </label>
                  <label>
                    CVV
                    <input type="password" defaultValue="123" />
                  </label>
                </div>
              </>
            )}
            {demoMethod === 'Netbanking' && (
              <label>
                Select Bank
                <input type="text" defaultValue="HDFC Bank (Test)" />
              </label>
            )}

            <button className="btn btn-primary btn-full" disabled={paying} onClick={confirmDemoPayment}>
              {paying ? 'Verifying Payment...' : `Pay ₹${Number(demoPayment.amount).toFixed(2)} Now`}
            </button>
          </div>
        </div>
      )}

      {/* AUTH MODAL */}
      {authModalOpen && (
        <div className="modal">
          <div className="modal-backdrop" onClick={() => setAuthModalOpen(false)} />
          <div className="modal-card card">
            <div className="modal-header">
              <div className="tabs">
                <button
                  className={`tab ${authTab === 'login' ? 'active' : ''}`}
                  onClick={() => setAuthTab('login')}
                >
                  Login
                </button>
                <button
                  className={`tab ${authTab === 'register' ? 'active' : ''}`}
                  onClick={() => setAuthTab('register')}
                >
                  Register
                </button>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setAuthModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {authTab === 'login' ? (
              <form onSubmit={handleLogin}>
                <label>
                  Email
                  <input
                    type="email"
                    required
                    placeholder="admin@example.com"
                    value={loginForm.email}
                    onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  />
                </label>
                <p className="hint">
                  Default admin: <code>admin@example.com</code> / <code>admin123</code>
                </p>
                <button type="submit" className="btn btn-primary btn-full">
                  Login
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister}>
                <div className="row-2">
                  <label>
                    First Name
                    <input
                      required
                      value={regForm.firstName}
                      onChange={(e) => setRegForm({ ...regForm, firstName: e.target.value })}
                    />
                  </label>
                  <label>
                    Last Name
                    <input
                      required
                      value={regForm.lastName}
                      onChange={(e) => setRegForm({ ...regForm, lastName: e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  Email
                  <input
                    type="email"
                    required
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  />
                </label>
                <div className="row-2">
                  <label>
                    Password
                    <input
                      type="password"
                      required
                      value={regForm.password}
                      onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    />
                  </label>
                  <label>
                    Phone
                    <input
                      required
                      value={regForm.phone}
                      onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  Street
                  <input
                    value={regForm.street}
                    onChange={(e) => setRegForm({ ...regForm, street: e.target.value })}
                  />
                </label>
                <div className="row-2">
                  <label>
                    City
                    <input
                      value={regForm.city}
                      onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                    />
                  </label>
                  <label>
                    State
                    <input
                      value={regForm.state}
                      onChange={(e) => setRegForm({ ...regForm, state: e.target.value })}
                    />
                  </label>
                </div>
                <div className="row-2">
                  <label>
                    Country
                    <input
                      value={regForm.country}
                      onChange={(e) => setRegForm({ ...regForm, country: e.target.value })}
                    />
                  </label>
                  <label>
                    Zipcode
                    <input
                      value={regForm.zipcode}
                      onChange={(e) => setRegForm({ ...regForm, zipcode: e.target.value })}
                    />
                  </label>
                </div>
                <button type="submit" className="btn btn-primary btn-full">
                  Create Account
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <strong>EcomStore</strong>
            <div className="muted">© {new Date().getFullYear()} EcomStore. All rights reserved.</div>
          </div>
          <div className="footer-links">
            <a onClick={() => showToast('Terms & Conditions: Standard e-commerce terms apply.')}>
              Terms &amp; Conditions
            </a>
            <a onClick={() => showToast('Privacy Policy: Your data is kept secure.')}>
              Privacy Policy
            </a>
            <a onClick={() => showToast('Refund Policy: 7-day easy returns.')}>
              Refund Policy
            </a>
            <a onClick={() => showToast('Support: support@ecomstore.local')}>
              Contact Support
            </a>
          </div>
        </div>
      </footer>

      {/* TOAST */}
      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
    </div>
  );
}

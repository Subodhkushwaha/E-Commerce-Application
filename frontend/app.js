let API_BASE = localStorage.getItem("ecom_api_base") || "http://localhost:8081";
let currentUser = JSON.parse(localStorage.getItem("ecom_user") || "null");
let allProducts = [];
let selectedCategory = "All";

const FALLBACK_IMG = "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=60";

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("apiUrlDisplay").textContent = API_BASE;
  document.getElementById("searchBtn").addEventListener("click", handleSearch);
  document.getElementById("searchInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleSearch();
  });
  updateAuthUI();
  loadProducts();
  if (currentUser) loadCart();
});

function showToast(message, type = "success") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = `toast ${type}`;
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.add("hidden"), 3200);
}

async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (currentUser && currentUser.id) {
    headers["X-User-ID"] = String(currentUser.id);
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      mode: "cors",
    });
  } catch (err) {
    throw new Error(`Cannot reach backend at ${API_BASE}. Make sure Spring Boot is running.`);
  }

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await res.json() : await res.text();

  if (!res.ok) {
    const msg = typeof data === "object" && data?.message ? data.message : (data || `Request failed (${res.status})`);
    throw new Error(msg);
  }
  return data;
}

function changeApiUrl() {
  const next = prompt("Enter Spring Boot Backend URL:", API_BASE);
  if (next && next.trim()) {
    API_BASE = next.trim().replace(/\/+$/, "");
    localStorage.setItem("ecom_api_base", API_BASE);
    document.getElementById("apiUrlDisplay").textContent = API_BASE;
    loadProducts();
    if (currentUser) loadCart();
    showToast("Backend URL updated");
  }
}

/* ---------------- NAVIGATION & AUTH UI ---------------- */
function showView(view) {
  ["shopView", "ordersView", "adminView"].forEach((id) => {
    document.getElementById(id).classList.add("hidden");
  });
  document.getElementById(`${view}View`).classList.remove("hidden");

  if (view === "orders") loadOrders();
  if (view === "admin") renderAdminProducts();
}

function updateAuthUI() {
  const authBtn = document.getElementById("authBtn");
  const userChip = document.getElementById("userChip");
  const ordersNav = document.getElementById("ordersNavBtn");
  const adminNav = document.getElementById("adminNavBtn");

  if (currentUser) {
    authBtn.classList.add("hidden");
    userChip.classList.remove("hidden");
    document.getElementById("userNameLabel").textContent = `${currentUser.firstName || "User"} (${currentUser.role})`;
    ordersNav.classList.remove("hidden");
    if (currentUser.role === "ADMIN") {
      adminNav.classList.remove("hidden");
    } else {
      adminNav.classList.add("hidden");
    }
  } else {
    authBtn.classList.remove("hidden");
    userChip.classList.add("hidden");
    ordersNav.classList.add("hidden");
    adminNav.classList.add("hidden");
    document.getElementById("cartCount").textContent = "0";
  }
}

/* ---------------- PRODUCTS ---------------- */
async function loadProducts() {
  try {
    allProducts = await apiFetch("/api/products");
    renderCategories();
    renderProducts();
    renderAdminProducts();
  } catch (err) {
    showToast(err.message, "error");
    document.getElementById("productsGrid").innerHTML = `<div class="card muted">${err.message}</div>`;
  }
}

async function handleSearch() {
  const q = document.getElementById("searchInput").value.trim();
  try {
    if (!q) {
      await loadProducts();
      return;
    }
    allProducts = await apiFetch(`/api/products/search?keyWord=${encodeURIComponent(q)}`);
    selectedCategory = "All";
    renderCategories();
    renderProducts();
  } catch (err) {
    showToast(err.message, "error");
  }
}

function renderCategories() {
  const cats = ["All", ...new Set(allProducts.map((p) => p.category || "General"))];
  const container = document.getElementById("categoryFilters");
  container.innerHTML = cats
    .map(
      (c) =>
        `<button class="pill ${c === selectedCategory ? "active" : ""}" onclick="selectCategory('${c.replace(/'/g, "\\'")}')">${c}</button>`
    )
    .join("");
}

function selectCategory(cat) {
  selectedCategory = cat;
  renderCategories();
  renderProducts();
}

function renderProducts() {
  const grid = document.getElementById("productsGrid");
  const filtered =
    selectedCategory === "All"
      ? allProducts
      : allProducts.filter((p) => (p.category || "General") === selectedCategory);

  if (!filtered.length) {
    grid.innerHTML = `<div class="card muted">No products found.</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((p) => {
      const stock = p.stockQuantity ?? p.stock ?? 0;
      const out = stock <= 0;
      return `
        <article class="card product-card">
          <img class="product-img" src="${p.imageUrl || FALLBACK_IMG}" alt="${escapeHtml(p.name)}" onerror="this.src='${FALLBACK_IMG}'" />
          <div class="product-body">
            <span class="product-cat">${escapeHtml(p.category || "General")}</span>
            <h3>${escapeHtml(p.name)}</h3>
            <p class="product-desc">${escapeHtml(p.description || "")}</p>
            <div class="product-footer">
              <div>
                <div class="price">₹${Number(p.price || 0).toFixed(2)}</div>
                <div class="muted">${out ? "Out of stock" : `In stock: ${stock}`}</div>
              </div>
              <button class="btn btn-primary btn-sm" ${out ? "disabled" : ""} onclick="addToCart(${p.id})">
                ${out ? "Sold Out" : "Add to Cart"}
              </button>
            </div>
          </div>
        </article>`;
    })
    .join("");
}

/* ---------------- CART ---------------- */
function toggleCart(open) {
  document.getElementById("cartOverlay").classList.toggle("hidden", !open);
  document.getElementById("cartDrawer").classList.toggle("hidden", !open);
  if (open && currentUser) loadCart();
}

async function addToCart(productId) {
  if (!currentUser) {
    openAuthModal();
    showToast("Please login to add items to your cart", "error");
    return;
  }
  try {
    await apiFetch("/api/cart", {
      method: "POST",
      body: JSON.stringify({ productId, quantity: 1 }),
    });
    showToast("Added to cart");
    await loadCart();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function loadCart() {
  if (!currentUser) return;
  try {
    const items = await apiFetch("/api/cart");
    const count = items.reduce((sum, i) => sum + (i.quantity || 0), 0);
    const total = items.reduce((sum, i) => sum + Number(i.price || 0), 0);

    document.getElementById("cartCount").textContent = String(count);
    document.getElementById("cartTotal").textContent = `₹${total.toFixed(2)}`;

    const body = document.getElementById("cartItems");
    if (!items.length) {
      body.innerHTML = `<p class="muted">Your cart is empty.</p>`;
      return;
    }

    body.innerHTML = items
      .map(
        (item) => `
        <div class="cart-item">
          <img src="${item.product?.imageUrl || FALLBACK_IMG}" alt="" onerror="this.src='${FALLBACK_IMG}'" />
          <div class="cart-item-info">
            <div><strong>${escapeHtml(item.product?.name || "Product")}</strong></div>
            <div class="muted">Qty: ${item.quantity} • ₹${Number(item.price || 0).toFixed(2)}</div>
          </div>
          <button class="btn btn-danger btn-xs" onclick="removeFromCart(${item.product?.id})">Remove</button>
        </div>`
      )
      .join("");
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function removeFromCart(productId) {
  try {
    await apiFetch(`/api/cart/item/${productId}`, { method: "DELETE" });
    showToast("Item removed");
    await loadCart();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function placeOrder() {
  if (!currentUser) {
    openAuthModal();
    return;
  }
  try {
    const order = await apiFetch("/api/order", { method: "POST" });
    showToast(`Order #${order.id} placed successfully!`);
    toggleCart(false);
    await loadCart();
    await loadProducts();
  } catch (err) {
    showToast("Cart is empty or item out of stock", "error");
  }
}

/* ---------------- ORDERS ---------------- */
async function loadOrders() {
  if (!currentUser) return;
  try {
    const orders = await apiFetch("/api/order");
    const list = document.getElementById("ordersList");
    if (!orders.length) {
      list.innerHTML = `<div class="card muted">No orders placed yet.</div>`;
      return;
    }
    list.innerHTML = orders
      .map(
        (o) => `
        <div class="card">
          <div class="order-card-head">
            <div>
              <strong>Order #${o.id}</strong>
              <div class="muted">${o.createdAt ? new Date(o.createdAt).toLocaleString() : ""}</div>
            </div>
            <div>
              <span class="status-badge">${o.status}</span>
              <strong style="margin-left:10px">₹${Number(o.totalAmount || 0).toFixed(2)}</strong>
            </div>
          </div>
          ${(o.items || [])
            .map(
              (it) => `
              <div class="order-item-row">
                <span>${escapeHtml(it.productName)} × ${it.quantity}</span>
                <span>₹${Number(it.subTotal || 0).toFixed(2)}</span>
              </div>`
            )
            .join("")}
        </div>`
      )
      .join("");
  } catch (err) {
    showToast(err.message, "error");
  }
}

/* ---------------- ADMIN ---------------- */
function renderAdminProducts() {
  const list = document.getElementById("adminProductsList");
  if (!list) return;
  if (!allProducts.length) {
    list.innerHTML = `<p class="muted">No products available.</p>`;
    return;
  }
  list.innerHTML = allProducts
    .map(
      (p) => `
      <div class="admin-row">
        <div>
          <strong>${escapeHtml(p.name)}</strong>
          <div class="muted">${escapeHtml(p.category)} • ₹${Number(p.price || 0).toFixed(2)} • Stock: ${p.stockQuantity ?? 0}</div>
        </div>
        <div class="form-actions">
          <button class="btn btn-outline btn-xs" onclick="editProduct(${p.id})">Edit</button>
          <button class="btn btn-danger btn-xs" onclick="deleteProduct(${p.id})">Delete</button>
        </div>
      </div>`
    )
    .join("");
}

function editProduct(id) {
  const p = allProducts.find((item) => item.id === id);
  if (!p) return;
  document.getElementById("editProductId").value = p.id;
  document.getElementById("prodName").value = p.name || "";
  document.getElementById("prodCategory").value = p.category || "";
  document.getElementById("prodPrice").value = p.price ?? 0;
  document.getElementById("prodStock").value = p.stockQuantity ?? 0;
  document.getElementById("prodImage").value = p.imageUrl || "";
  document.getElementById("prodDesc").value = p.description || "";
  document.getElementById("productFormTitle").textContent = `Edit Product #${p.id}`;
  document.getElementById("cancelEditBtn").classList.remove("hidden");
}

function resetProductForm() {
  document.getElementById("productForm").reset();
  document.getElementById("editProductId").value = "";
  document.getElementById("productFormTitle").textContent = "Add New Product";
  document.getElementById("cancelEditBtn").classList.add("hidden");
}

async function saveProduct(e) {
  e.preventDefault();
  const id = document.getElementById("editProductId").value;
  const payload = {
    name: document.getElementById("prodName").value.trim(),
    category: document.getElementById("prodCategory").value.trim(),
    price: Number(document.getElementById("prodPrice").value),
    stockQuantity: Number(document.getElementById("prodStock").value),
    imageUrl: document.getElementById("prodImage").value.trim(),
    description: document.getElementById("prodDesc").value.trim(),
  };

  try {
    if (id) {
      await apiFetch(`/api/products/${id}`, { method: "PUT", body: JSON.stringify(payload) });
      showToast("Product updated");
    } else {
      await apiFetch("/api/products", { method: "POST", body: JSON.stringify(payload) });
      showToast("Product created");
    }
    resetProductForm();
    await loadProducts();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deleteProduct(id) {
  try {
    await apiFetch(`/api/products/${id}`, { method: "DELETE" });
    showToast("Product deleted");
    await loadProducts();
  } catch (err) {
    showToast(err.message, "error");
  }
}

/* ---------------- AUTH MODAL ---------------- */
function openAuthModal() {
  document.getElementById("authModal").classList.remove("hidden");
}

function closeAuthModal() {
  document.getElementById("authModal").classList.add("hidden");
}

function switchAuthTab(tab) {
  const isLogin = tab === "login";
  document.getElementById("loginForm").classList.toggle("hidden", !isLogin);
  document.getElementById("registerForm").classList.toggle("hidden", isLogin);
  document.getElementById("loginTabBtn").classList.toggle("active", isLogin);
  document.getElementById("registerTabBtn").classList.toggle("active", !isLogin);
}

async function handleLogin(e) {
  e.preventDefault();
  try {
    const res = await apiFetch("/api/user/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("loginEmail").value.trim(),
        password: document.getElementById("loginPassword").value,
      }),
    });
    currentUser = res.user;
    localStorage.setItem("ecom_user", JSON.stringify(currentUser));
    updateAuthUI();
    closeAuthModal();
    loadCart();
    showToast("Logged in!");
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const payload = {
    firstName: document.getElementById("regFirstName").value.trim(),
    lastName: document.getElementById("regLastName").value.trim(),
    email: document.getElementById("regEmail").value.trim(),
    password: document.getElementById("regPassword").value,
    phone: document.getElementById("regPhone").value.trim(),
    address: {
      street: document.getElementById("regStreet").value.trim(),
      city: document.getElementById("regCity").value.trim(),
      state: document.getElementById("regState").value.trim(),
      country: document.getElementById("regCountry").value.trim(),
      zipcode: document.getElementById("regZip").value.trim(),
    },
  };

  try {
    await apiFetch("/api/user", { method: "POST", body: JSON.stringify(payload) });
    showToast("Account created! You can now log in.");
    switchAuthTab("login");
    document.getElementById("loginEmail").value = payload.email;
  } catch (err) {
    showToast(err.message, "error");
  }
}

function logout() {
  currentUser = null;
  localStorage.removeItem("ecom_user");
  updateAuthUI();
  showView("shop");
  showToast("Logged out");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

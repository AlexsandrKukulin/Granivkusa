(function () {
  const CART_KEY = "backery_cart_v1";
  const FAV_KEY = "backery_fav_v1";
  const PROFILE_KEY = "backery_profile_v1";
  const ORDERS_KEY = "backery_orders_v1";

  const MAX_QTY = 9999;

  function normalizeQty(qty) {
    const n = parseInt(qty, 10);
    if (!Number.isFinite(n) || n < 1) return 1;
    return Math.min(n, MAX_QTY);
  }

  function isValidProductId(id) {
    if (typeof id !== "string" || !/^[a-z0-9._-]+$/i.test(id)) return false;
    return Array.isArray(window.PRODUCTS) && window.PRODUCTS.some((p) => p.id === id);
  }

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function write(key, value, { silent } = {}) {
    localStorage.setItem(key, JSON.stringify(value));
    if (!silent) {
      document.dispatchEvent(new CustomEvent("store:change", { detail: { key } }));
    }
  }

  function readAndSanitize(key, sanitizer, fallback) {
    const stored = read(key, fallback);
    const clean = sanitizer(stored);
    if (JSON.stringify(stored) !== JSON.stringify(clean)) {
      write(key, clean, { silent: true });
    }
    return clean;
  }

  function sanitizeCart(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const cart = {};
    for (const [id, qty] of Object.entries(raw)) {
      if (!isValidProductId(id)) continue;
      cart[id] = normalizeQty(qty);
    }
    return cart;
  }

  function sanitizeFavs(raw) {
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.filter(isValidProductId))];
  }

  function sanitizeProfile(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const clip = (v, max) => String(v ?? "").trim().slice(0, max);
    const profile = {
      org: clip(raw.org, 200),
      phone: clip(raw.phone, 40),
      email: clip(raw.email, 120),
      address: clip(raw.address, 300),
    };
    if (!profile.org && !profile.phone && !profile.email && !profile.address) return null;
    return profile;
  }

  function sanitizeOrder(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const id =
      typeof raw.id === "string" && /^ORD-[A-Z0-9]+$/.test(raw.id)
        ? raw.id.slice(0, 32)
        : "ORD-UNKNOWN";
    let createdAt = typeof raw.createdAt === "string" ? raw.createdAt : "";
    if (Number.isNaN(Date.parse(createdAt))) createdAt = new Date().toISOString();

    const items = Array.isArray(raw.items)
      ? raw.items
          .map((line) => {
            if (!line || typeof line !== "object") return null;
            if (!isValidProductId(line.id)) return null;
            const product = window.PRODUCTS.find((p) => p.id === line.id);
            const qty = normalizeQty(line.qty);
            const price = typeof product.price === "number" ? product.price : null;
            return {
              id: product.id,
              name: product.name,
              weight: product.weight,
              qty,
              price,
              lineTotal: typeof price === "number" ? price * qty : null,
            };
          })
          .filter(Boolean)
      : [];

    const customer =
      raw.customer && typeof raw.customer === "object" && !Array.isArray(raw.customer)
        ? {
            org: String(raw.customer.org ?? "").trim().slice(0, 200),
            phone: String(raw.customer.phone ?? "").trim().slice(0, 40),
            email: String(raw.customer.email ?? "").trim().slice(0, 120),
            address: String(raw.customer.address ?? "").trim().slice(0, 300),
            returns: String(raw.customer.returns ?? "").trim().slice(0, 40),
            comment: String(raw.customer.comment ?? "").trim().slice(0, 1000),
          }
        : {};

    const total =
      typeof raw.total === "number" && Number.isFinite(raw.total)
        ? raw.total
        : items.reduce((s, l) => s + (typeof l.lineTotal === "number" ? l.lineTotal : 0), 0);

    return { id, createdAt, total, items, customer, status: "stub" };
  }

  function sanitizeOrders(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map(sanitizeOrder).filter(Boolean).slice(0, 50);
  }

  function getCart() {
    return readAndSanitize(CART_KEY, sanitizeCart, {});
  }

  function setCart(cart) {
    write(CART_KEY, sanitizeCart(cart));
  }

  function cartCount() {
    return Object.values(getCart()).reduce((sum, qty) => sum + qty, 0);
  }

  function cartLines() {
    const cart = getCart();
    return Object.entries(cart)
      .map(([id, qty]) => {
        const product = window.PRODUCTS.find((p) => p.id === id);
        if (!product) return null;
        const safeQty = normalizeQty(qty);
        const lineTotal =
          typeof product.price === "number" ? product.price * safeQty : null;
        return { ...product, qty: safeQty, lineTotal };
      })
      .filter(Boolean);
  }

  function cartTotal() {
    return cartLines().reduce(
      (sum, line) => sum + (typeof line.lineTotal === "number" ? line.lineTotal : 0),
      0
    );
  }

  function addToCart(id, qty = 1) {
    if (!isValidProductId(id)) return;
    const cart = getCart();
    cart[id] = normalizeQty((cart[id] || 0) + normalizeQty(qty));
    setCart(cart);
  }

  function setQty(id, qty) {
    if (!isValidProductId(id)) return;
    const cart = getCart();
    const n = normalizeQty(qty);
    if (n <= 0) delete cart[id];
    else cart[id] = n;
    setCart(cart);
  }

  function removeFromCart(id) {
    if (!isValidProductId(id)) return;
    const cart = getCart();
    delete cart[id];
    setCart(cart);
  }

  function clearCart() {
    setCart({});
  }

  function getFavs() {
    return readAndSanitize(FAV_KEY, sanitizeFavs, []);
  }

  function toggleFav(id) {
    if (!isValidProductId(id)) return false;
    const favs = new Set(getFavs());
    if (favs.has(id)) favs.delete(id);
    else favs.add(id);
    write(FAV_KEY, [...favs]);
    return favs.has(id);
  }

  function isFav(id) {
    return isValidProductId(id) && getFavs().includes(id);
  }

  function getProfile() {
    return sanitizeProfile(read(PROFILE_KEY, null));
  }

  function saveProfile(profile) {
    const clean = sanitizeProfile(profile);
    if (clean) write(PROFILE_KEY, clean);
    else localStorage.removeItem(PROFILE_KEY);
  }

  function getOrders() {
    return readAndSanitize(ORDERS_KEY, sanitizeOrders, []);
  }

  function saveOrder(order) {
    const clean = sanitizeOrder(order);
    if (!clean) return;
    const orders = getOrders();
    orders.unshift(clean);
    write(ORDERS_KEY, orders.slice(0, 50));
  }

  window.Store = {
    getCart,
    cartCount,
    cartLines,
    cartTotal,
    addToCart,
    setQty,
    removeFromCart,
    clearCart,
    getFavs,
    toggleFav,
    isFav,
    getProfile,
    saveProfile,
    getOrders,
    saveOrder,
  };
})();
(function () {
  const PAGE_SIZE = 12;
  const esc = (text) => window.Html.escape(text);

  function money(n) {
    if (n == null || Number.isNaN(n)) return "по запросу";
    return new Intl.NumberFormat("ru-RU").format(n) + " ₽";
  }

  function hasPricedItems(lines) {
    return lines.some((line) => typeof line.price === "number");
  }

  function toast(message) {
    let el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("is-visible"), 2200);
  }

  function updateBadges() {
    const count = Store.cartCount();
    document.querySelectorAll("[data-cart-badge]").forEach((el) => {
      el.dataset.count = String(count);
      el.textContent = count > 0 ? String(count) : "";
    });
  }

  function setHeaderOffset() {
    const header = document.querySelector(".site-header");
    if (!header) return;
    document.documentElement.style.setProperty("--header-offset", header.offsetHeight + "px");
  }

  function bindHeader() {
    const menuBtn = document.querySelector("[data-menu-toggle]");
    const panel = document.querySelector("[data-menu-panel]");
    const headerContainer = document.querySelector(".site-header .container");
    const mobileMenuMq = window.matchMedia("(max-width: 719px)");

    const placeMenuPanel = () => {
      if (!panel || !headerContainer) return;
      if (mobileMenuMq.matches) {
        if (panel.parentElement !== document.body) document.body.appendChild(panel);
        return;
      }
      const repLine = headerContainer.querySelector(".rep-line");
      if (panel.parentElement === headerContainer) return;
      if (repLine) repLine.insertAdjacentElement("afterend", panel);
      else headerContainer.appendChild(panel);
    };

    placeMenuPanel();

    let backdrop = document.querySelector("[data-menu-backdrop]");
    if (panel && !backdrop) {
      backdrop = document.createElement("button");
      backdrop.type = "button";
      backdrop.className = "menu-backdrop";
      backdrop.dataset.menuBackdrop = "";
      backdrop.setAttribute("aria-label", "Закрыть меню");
      document.body.appendChild(backdrop);
    }

    const setMenuOpen = (open) => {
      if (!panel) return;
      panel.classList.toggle("is-open", open);
      backdrop?.classList.toggle("is-open", open);
      document.body.classList.toggle("menu-open", open);
      menuBtn?.setAttribute("aria-expanded", open ? "true" : "false");
    };

    mobileMenuMq.addEventListener("change", () => {
      placeMenuPanel();
      setMenuOpen(false);
    });

    if (menuBtn && panel) {
      menuBtn.addEventListener("click", () => setMenuOpen(!panel.classList.contains("is-open")));
      backdrop?.addEventListener("click", () => setMenuOpen(false));
      panel.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => setMenuOpen(false));
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") setMenuOpen(false);
      });
    }

    setHeaderOffset();
    window.addEventListener("resize", setHeaderOffset);

    document.querySelectorAll("[data-contact-phone]").forEach((el) => {
      el.textContent = SITE.contacts.phone;
      if (el.tagName === "A") el.href = SITE.contacts.phoneHref;
    });
    document.querySelectorAll("[data-contact-email]").forEach((el) => {
      el.textContent = SITE.contacts.email;
      if (el.tagName === "A") el.href = SITE.contacts.emailHref;
    });
    document.querySelectorAll("[data-contact-telegram]").forEach((el) => {
      if (el.tagName === "A") el.href = SITE.contacts.telegram;
    });
    document.querySelectorAll("[data-contact-max]").forEach((el) => {
      if (el.tagName === "A") el.href = SITE.contacts.max;
    });
    document.querySelectorAll("[data-rep-name]").forEach((el) => {
      el.textContent = SITE.repName;
    });

    const minFormatted = new Intl.NumberFormat("ru-RU").format(SITE.minOrder) + " ₽";
    document.querySelectorAll("[data-min-order-short]").forEach((el) => {
      el.textContent = "от " + minFormatted;
    });
    document.querySelectorAll("[data-min-order-long]").forEach((el) => {
      el.textContent = minFormatted;
    });
  }

  function productCard(product) {
    const id = window.Html.safeProductId(product.id);
    if (!id) return "";
    const fav = Store.isFav(id);
    const imgSrc = window.Html.safeImageSrc(product.image);
    const titleAttr = product.desc ? ` title="${esc(product.desc)}"` : "";
    return `
      <article class="product-card" data-product-id="${esc(id)}"${titleAttr}>
        <div class="product-media">
          ${
            imgSrc
              ? `<img src="${esc(imgSrc)}" alt="${esc(product.name)}" loading="lazy" width="400" height="400" />`
              : "Фото позже"
          }
          <button type="button" class="fav-btn ${fav ? "is-active" : ""}" data-fav="${esc(id)}" aria-label="В избранное">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="${fav ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>
          </button>
        </div>
        <div class="product-body">
          <div class="product-name">${esc(product.name)}</div>
          <div class="product-meta">${esc(product.weight)}</div>
          <div class="product-price">${esc(money(product.price))}</div>
          <div class="product-actions">
            <input class="qty-input" type="number" min="1" max="9999" value="1" data-qty="${esc(id)}" aria-label="Количество">
            <button type="button" class="btn btn-primary" data-add="${esc(id)}">Добавить</button>
          </div>
        </div>
      </article>
    `;
  }

  function initCatalog() {
    const grid = document.querySelector("[data-product-grid]");
    const cats = document.querySelector("[data-categories]");
    const search = document.querySelector("[data-search]");
    const loadMore = document.querySelector("[data-load-more]");
    const title = document.querySelector("[data-catalog-title]");
    if (!grid || !cats) return;

    let active = "all";
    let query = "";
    let visible = PAGE_SIZE;
    const favoritesOnly = grid.dataset.mode === "favorites";

    function filtered() {
      let list = window.PRODUCTS.slice();
      if (favoritesOnly) {
        const favs = new Set(Store.getFavs());
        list = list.filter((p) => favs.has(p.id));
      } else if (active === "hits" || active === "new") {
        list = list.filter((p) => p.tags.includes(active));
      } else if (active !== "all") {
        list = list.filter((p) => p.category === active);
      }
      if (query) {
        const q = query.toLowerCase();
        list = list.filter((p) => p.name.toLowerCase().includes(q));
      }
      return list;
    }

    function render() {
      const list = filtered();
      const slice = list.slice(0, visible);
      if (!slice.length) {
        grid.innerHTML = `<div class="empty-state">${
          favoritesOnly
            ? "В избранном пока пусто. Отметьте товары сердечком в каталоге."
            : "Ничего не найдено. Измените поиск или категорию."
        }</div>`;
      } else {
        grid.innerHTML = slice.map(productCard).join("");
      }
      if (title && !favoritesOnly) {
        const cat = CATEGORIES.find((c) => c.id === active);
        title.textContent = cat ? cat.name : "Каталог";
      }
      if (loadMore) {
        loadMore.hidden = slice.length >= list.length;
      }
    }

    cats.innerHTML = CATEGORIES.map(
      (c) =>
        `<button type="button" class="chip ${c.id === active ? "is-active" : ""}" data-cat="${esc(c.id)}">${esc(c.name)}</button>`
    ).join("");

    cats.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      active = btn.dataset.cat;
      visible = PAGE_SIZE;
      cats.querySelectorAll(".chip").forEach((chip) => {
        chip.classList.toggle("is-active", chip.dataset.cat === active);
      });
      render();
    });

    if (search) {
      search.addEventListener("input", () => {
        query = search.value.trim();
        visible = PAGE_SIZE;
        render();
      });
    }

    if (loadMore) {
      loadMore.addEventListener("click", () => {
        visible += PAGE_SIZE;
        render();
      });
    }

    grid.addEventListener("click", (e) => {
      const favBtn = e.target.closest("[data-fav]");
      if (favBtn) {
        const favId = window.Html.safeProductId(favBtn.dataset.fav);
        if (!favId) return;
        Store.toggleFav(favId);
        toast("Избранное обновлено");
        render();
        return;
      }
      const addBtn = e.target.closest("[data-add]");
      if (addBtn) {
        const id = window.Html.safeProductId(addBtn.dataset.add);
        if (!id) return;
        const qtyEl = grid.querySelector(`[data-qty="${CSS.escape(id)}"]`);
        const qty = Math.min(9999, Math.max(1, parseInt(qtyEl?.value || "1", 10) || 1));
        Store.addToCart(id, qty);
        toast("Добавлено в корзину");
        updateBadges();
      }
    });

    document.addEventListener("store:change", () => {
      if (favoritesOnly) render();
      updateBadges();
    });

    render();
  }

  function initCartPage() {
    const list = document.querySelector("[data-cart-list]");
    const summary = document.querySelector("[data-cart-summary]");
    const form = document.querySelector("[data-checkout-form]");
    if (!list || !summary) return;

    function render() {
      const lines = Store.cartLines();
      const total = Store.cartTotal();
      if (!lines.length) {
        list.innerHTML = `<div class="empty-state">Корзина пуста. Добавьте товары из каталога.</div>`;
      } else {
        list.innerHTML = lines
          .map((line) => {
            const id = window.Html.safeProductId(line.id);
            if (!id) return "";
            const imgSrc = window.Html.safeImageSrc(line.image);
            const qty = Math.min(9999, Math.max(1, parseInt(line.qty, 10) || 1));
            return `
          <div class="cart-item" data-line="${esc(id)}">
            <div class="cart-thumb">${
              imgSrc
                ? `<img src="${esc(imgSrc)}" alt="" width="72" height="72" />`
                : "Фото позже"
            }</div>
            <div>
              <h3>${esc(line.name)}</h3>
              <div class="meta">${esc(line.weight)} · ${esc(money(line.price))}</div>
            </div>
            <div class="cart-item-actions">
              <input class="qty-input" type="number" min="1" max="9999" value="${qty}" data-set-qty="${esc(id)}" aria-label="Количество">
              <div class="product-price">${esc(money(line.lineTotal))}</div>
              <button type="button" class="remove-btn" data-remove="${esc(id)}">Удалить</button>
            </div>
          </div>`;
          })
          .join("");
      }

      const priced = hasPricedItems(lines);
      const ok = !priced || total >= SITE.minOrder;
      const note = !priced
        ? "Цены уточняются у менеджера. Состав заказа сохраним и свяжемся с вами."
        : ok
          ? "Минимальный заказ выполнен."
          : `Минимальный заказ — ${money(SITE.minOrder)}. Осталось ${money(Math.max(0, SITE.minOrder - total))}.`;
      summary.innerHTML = `
        <div class="summary-row"><span>Позиций</span><span>${lines.length}</span></div>
        <div class="summary-row"><span>Товаров</span><span>${Store.cartCount()}</span></div>
        <div class="summary-row total"><span>Итого</span><span>${esc(priced ? money(total) : "по запросу")}</span></div>
        <p class="min-order-note ${ok ? "ok" : ""}">${esc(note)}</p>
      `;
    }

    list.addEventListener("change", (e) => {
      const input = e.target.closest("[data-set-qty]");
      if (!input) return;
      const id = window.Html.safeProductId(input.dataset.setQty);
      if (!id) return;
      Store.setQty(id, parseInt(input.value || "1", 10) || 1);
      render();
      updateBadges();
    });

    list.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove]");
      if (!btn) return;
      const id = window.Html.safeProductId(btn.dataset.remove);
      if (!id) return;
      Store.removeFromCart(id);
      render();
      updateBadges();
    });

    if (form) {
      const saved = Store.getProfile();
      if (saved) {
        Object.entries(saved).forEach(([key, value]) => {
          const field = form.elements.namedItem(key);
          if (field && "value" in field) field.value = value;
        });
        if (form.elements.namedItem("remember")) {
          form.elements.namedItem("remember").checked = true;
        }
      }

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const lines = Store.cartLines();
        if (!lines.length) {
          toast("Корзина пуста");
          return;
        }
        const total = Store.cartTotal();
        if (hasPricedItems(lines) && total < SITE.minOrder) {
          toast(`Минимальный заказ ${money(SITE.minOrder)}`);
          return;
        }

        const data = Object.fromEntries(new FormData(form).entries());
        const order = {
          id: "ORD-" + Date.now().toString(36).toUpperCase(),
          createdAt: new Date().toISOString(),
          total,
          items: lines,
          customer: data,
          status: "stub",
        };

        if (data.remember === "on") {
          Store.saveProfile({
            org: data.org || "",
            phone: data.phone || "",
            email: data.email || "",
            address: data.address || "",
          });
        }

        Store.saveOrder(order);
        Store.clearCart();
        form.reset();
        render();
        updateBadges();
        toast("Заказ сохранён локально (заглушка). Номер: " + order.id);
      });
    }

    document.addEventListener("store:change", render);
    render();
  }

  function initAccountStub() {
    const box = document.querySelector("[data-local-orders]");
    if (!box) return;
    const orders = Store.getOrders();
    if (!orders.length) {
      box.innerHTML = `<p class="form-note">Пока нет локально сохранённых заказов. Когда появится настоящий ЛК — сюда подключится сервер.</p>`;
      return;
    }
    box.innerHTML = orders
      .map((o) => {
        const id = typeof o.id === "string" && /^ORD-[A-Z0-9]+$/.test(o.id) ? o.id : "ORD-UNKNOWN";
        const when = (() => {
          const d = new Date(o.createdAt);
          return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("ru-RU");
        })();
        return `
      <div class="cart-summary" style="margin-bottom:10px">
        <div class="summary-row"><span>${esc(id)}</span><span>${esc(when)}</span></div>
        <div class="summary-row total"><span>Сумма</span><span>${esc(money(o.total))}</span></div>
        <p class="form-note">Статус: заглушка (локально в браузере)</p>
      </div>`;
      })
      .join("");
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindHeader();
    if (document.fonts?.ready) {
      document.fonts.ready.then(setHeaderOffset);
    }
    updateBadges();
    initCatalog();
    initCartPage();
    initAccountStub();
    document.addEventListener("store:change", updateBadges);
  });

  window.AppUI = { money, toast, updateBadges };
})();

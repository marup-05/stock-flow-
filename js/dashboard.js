/* ==========================================================================
   StockFlow - Dashboard module
   Renders live LocalStorage metrics, recent orders, and top-selling products.
   ========================================================================== */

(() => {
  "use strict";

  const storage = window.StockFlowStorage;
  const dashboardPage = document.getElementById("dashboard");

  if (!storage || !dashboardPage) {
    return;
  }

  const elements = {
    totalProducts: dashboardPage.querySelector('[data-stat="total-products"]'),
    totalOrders: dashboardPage.querySelector('[data-stat="total-orders"]'),
    totalRevenue: dashboardPage.querySelector('[data-stat="total-revenue"]'),
    lowStockProducts: dashboardPage.querySelector('[data-stat="low-stock-products"]'),
    productsBadge: document.getElementById("dashboardProductsBadge"),
    ordersBadge: document.getElementById("dashboardOrdersBadge"),
    revenueBadge: document.getElementById("dashboardRevenueBadge"),
    lowStockBadge: document.getElementById("dashboardLowStockBadge"),
    productsMeta: document.getElementById("dashboardProductsMeta"),
    ordersMeta: document.getElementById("dashboardOrdersMeta"),
    revenueMeta: document.getElementById("dashboardRevenueMeta"),
    lowStockMeta: document.getElementById("dashboardLowStockMeta"),
    healthRing: document.getElementById("dashboardHealthRing"),
    healthValue: document.getElementById("dashboardHealthValue"),
    healthLabel: document.getElementById("dashboardHealthLabel"),
    healthCopy: document.getElementById("dashboardHealthCopy"),
    recentOrdersWrap: document.getElementById("dashboardRecentOrdersWrap"),
    recentOrdersBody: document.getElementById("dashboardRecentOrdersBody"),
    recentOrdersEmpty: document.getElementById("dashboardRecentOrdersEmpty"),
    topProductsTag: document.getElementById("dashboardTopProductsTag"),
    topProductsList: document.getElementById("dashboardTopProductsList"),
    topProductsEmpty: document.getElementById("dashboardTopProductsEmpty"),
    dataStatus: document.getElementById("dashboardDataStatus"),
  };

  const requiredElements = Object.values(elements);

  if (requiredElements.some((element) => !element)) {
    return;
  }

  const CURRENCY_FORMATTER = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const CURRENCY_COMPACT_FORMATTER = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const NUMBER_FORMATTER = new Intl.NumberFormat("en-US");
  const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const DATETIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const STATUS_META = {
    pending: { label: "Pending", className: "status--pending" },
    processing: { label: "Processing", className: "status--processing" },
    shipped: { label: "Shipped", className: "status--shipped" },
    completed: { label: "Completed", className: "status--delivered" },
    cancelled: { label: "Cancelled", className: "status--cancelled" },
  };
  const REVENUE_ELIGIBLE_STATUSES = new Set(["pending", "processing", "shipped", "completed"]);
  const AVATAR_CLASSES = ["avatar--indigo", "avatar--cyan", "avatar--amber", "avatar--green", "avatar--rose"];
  const THUMBNAIL_CLASSES = ["product-thumb--violet", "product-thumb--cyan", "product-thumb--amber", "product-thumb--green"];
  const HTML_ESCAPES = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  const HEALTH_COLORS = {
    good: { accent: "#6ee7b7", glow: "rgba(110, 231, 183, 0.18)" },
    warning: { accent: "#fcd34d", glow: "rgba(252, 211, 77, 0.16)" },
    critical: { accent: "#fb7185", glow: "rgba(251, 113, 133, 0.16)" },
    empty: { accent: "#94a3b8", glow: "rgba(148, 163, 184, 0.12)" },
  };

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
  }

  function roundCurrency(value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  }

  function pluralize(count, singular, plural = `${singular}s`) {
    return count === 1 ? singular : plural;
  }

  function getInitials(name) {
    const words = String(name).trim().split(/\s+/).filter(Boolean);

    if (words.length === 0) {
      return "?";
    }

    if (words.length === 1) {
      return words[0].slice(0, 2).toUpperCase();
    }

    return `${words[0].charAt(0)}${words[words.length - 1].charAt(0)}`.toUpperCase();
  }

  function getClassFromHash(name, classes) {
    let hash = 0;
    const value = String(name);

    for (let index = 0; index < value.length; index += 1) {
      hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
    }

    return classes[hash % classes.length];
  }

  function normalizeProduct(rawProduct) {
    if (!rawProduct || typeof rawProduct !== "object") {
      return null;
    }

    const name = typeof rawProduct.name === "string" ? rawProduct.name.trim() : "";
    const sku = typeof rawProduct.sku === "string" ? rawProduct.sku.trim() : "";
    const category = typeof rawProduct.category === "string" ? rawProduct.category.trim() : "";
    const price = Number(rawProduct.price);
    const stock = Number(rawProduct.stock);
    const threshold = Number(rawProduct.threshold);

    if (
      !name ||
      !sku ||
      !category ||
      !Number.isFinite(price) ||
      !Number.isFinite(stock) ||
      !Number.isFinite(threshold)
    ) {
      return null;
    }

    const storedId = typeof rawProduct.id === "string" ? rawProduct.id.trim() : "";

    return {
      id: storedId || `product_${name.toLowerCase().replace(/\s+/g, "-")}`,
      name,
      category,
      price: roundCurrency(Math.max(0, price)),
      stock: Math.max(0, Math.round(stock)),
      threshold: Math.max(0, Math.round(threshold)),
    };
  }

  function normalizeOrderItem(rawItem) {
    if (!rawItem || typeof rawItem !== "object") {
      return null;
    }

    const name = typeof rawItem.name === "string" ? rawItem.name.trim() : "";
    const productId = typeof rawItem.productId === "string" ? rawItem.productId.trim() : "";
    const unitPrice = Number(rawItem.unitPrice);
    const quantity = Number(rawItem.quantity);

    if (
      !productId ||
      !name ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(unitPrice) ||
      unitPrice < 0
    ) {
      return null;
    }

    const normalizedPrice = roundCurrency(unitPrice);

    return {
      productId,
      name,
      quantity,
      unitPrice: normalizedPrice,
      lineTotal: roundCurrency(normalizedPrice * quantity),
    };
  }

  function normalizeOrder(rawOrder) {
    if (!rawOrder || typeof rawOrder !== "object") {
      return null;
    }

    const id = typeof rawOrder.id === "string" ? rawOrder.id.trim() : "";
    const customerName = typeof rawOrder.customerName === "string" ? rawOrder.customerName.trim() : "";
    const rawItems = Array.isArray(rawOrder.items) ? rawOrder.items : [];
    const items = rawItems.map(normalizeOrderItem).filter(Boolean);
    const normalizedStatus = typeof rawOrder.status === "string" ? rawOrder.status.toLowerCase() : "";
    const status = STATUS_META[normalizedStatus] ? normalizedStatus : "pending";
    const createdDate = new Date(rawOrder.createdAt);

    if (!id || !customerName || items.length === 0 || Number.isNaN(createdDate.getTime())) {
      return null;
    }

    return {
      id,
      customerName,
      items,
      status,
      total: roundCurrency(items.reduce((total, item) => total + item.lineTotal, 0)),
      createdAt: createdDate.toISOString(),
    };
  }

  function loadProducts() {
    return storage.getProducts().map(normalizeProduct).filter(Boolean);
  }

  function loadOrders() {
    return storage
      .getOrders()
      .map(normalizeOrder)
      .filter(Boolean)
      .sort((first, second) => {
        const dateDifference = new Date(second.createdAt) - new Date(first.createdAt);
        return dateDifference !== 0 ? dateDifference : second.id.localeCompare(first.id);
      });
  }

  function getCategories(products) {
    return new Set(products.map((product) => product.category.toLowerCase()));
  }

  function getLowStockProducts(products) {
    return products.filter((product) => product.stock <= product.threshold);
  }

  function getOutOfStockProducts(products) {
    return products.filter((product) => product.stock === 0);
  }

  function getRevenueEligibleOrders(orders) {
    return orders.filter((order) => REVENUE_ELIGIBLE_STATUSES.has(order.status));
  }

  function getRevenueFromOrders(orders) {
    const total = orders.reduce(
      (orderTotal, order) => orderTotal + order.items.reduce((itemTotal, item) => itemTotal + item.lineTotal, 0),
      0,
    );

    return roundCurrency(total);
  }

  function getTopSellingProducts(completedOrders, products) {
    const productsById = new Map(products.map((product) => [product.id, product]));
    const productsByName = new Map(products.map((product) => [product.name.toLowerCase(), product]));
    const productTotals = new Map();

    completedOrders.forEach((order) => {
      order.items.forEach((item) => {
        const key = item.productId ? `id:${item.productId}` : `name:${item.name.toLowerCase()}`;
        const current = productTotals.get(key) || {
          productId: item.productId,
          name: item.name,
          units: 0,
          revenue: 0,
        };

        current.units += item.quantity;
        current.revenue = roundCurrency(current.revenue + item.lineTotal);
        productTotals.set(key, current);
      });
    });

    const ranked = Array.from(productTotals.values()).sort((first, second) => {
      if (second.units !== first.units) {
        return second.units - first.units;
      }

      if (second.revenue !== first.revenue) {
        return second.revenue - first.revenue;
      }

      return first.name.localeCompare(second.name);
    });
    const highestUnits = ranked.length > 0 ? ranked[0].units : 0;

    return ranked.slice(0, 4).map((productTotal) => {
      const catalogProduct =
        productsById.get(productTotal.productId) || productsByName.get(productTotal.name.toLowerCase());
      const percentage = highestUnits > 0 ? Math.max(1, Math.round((productTotal.units / highestUnits) * 100)) : 0;

      return {
        ...productTotal,
        category: catalogProduct ? catalogProduct.category : "Product removed",
        percentage,
      };
    });
  }

  function renderStats(products, orders) {
    const categories = getCategories(products);
    const lowStockProducts = getLowStockProducts(products);
    const outOfStockProducts = getOutOfStockProducts(products);
    const completedOrders = orders.filter((order) => order.status === "completed");
    const pendingOrders = orders.filter((order) => order.status === "pending");
    const revenueEligibleOrders = getRevenueEligibleOrders(orders);
    const totalUnits = products.reduce((total, product) => total + product.stock, 0);
    const totalRevenue = getRevenueFromOrders(revenueEligibleOrders);

    elements.totalProducts.textContent = NUMBER_FORMATTER.format(products.length);
    elements.totalOrders.textContent = NUMBER_FORMATTER.format(orders.length);
    elements.totalRevenue.textContent = CURRENCY_FORMATTER.format(totalRevenue);
    elements.lowStockProducts.textContent = NUMBER_FORMATTER.format(lowStockProducts.length);

    elements.productsBadge.textContent = `${NUMBER_FORMATTER.format(categories.size)} ${pluralize(
      categories.size,
      "category",
      "categories",
    )}`;
    elements.ordersBadge.textContent = `${NUMBER_FORMATTER.format(pendingOrders.length)} pending`;
    elements.revenueBadge.textContent = `${NUMBER_FORMATTER.format(revenueEligibleOrders.length)} included`;
    elements.lowStockBadge.textContent = `${NUMBER_FORMATTER.format(outOfStockProducts.length)} out of stock`;

    elements.productsMeta.textContent = products.length
      ? `${NUMBER_FORMATTER.format(totalUnits)} total ${pluralize(totalUnits, "unit")} in stock`
      : "Add products to get started";
    elements.ordersMeta.textContent = orders.length
      ? `${NUMBER_FORMATTER.format(completedOrders.length)} completed ${pluralize(completedOrders.length, "order")}`
      : "No orders placed yet";
    elements.revenueMeta.textContent = "Excludes cancelled orders";
    elements.lowStockMeta.textContent = products.length
      ? "At or below the reorder threshold"
      : "No products to monitor";

    const healthyProducts = products.length - lowStockProducts.length;
    const healthPercentage = products.length > 0 ? Math.round((healthyProducts / products.length) * 100) : 0;

    renderHealth(products.length, lowStockProducts.length, outOfStockProducts.length, healthPercentage);
  }

  function renderHealth(productCount, lowStockCount, outOfStockCount, healthPercentage) {
    let label = "Looking good";
    let copy = `${healthPercentage}% of products are above threshold`;
    let color = HEALTH_COLORS.good;

    if (productCount === 0) {
      label = "No inventory yet";
      copy = "Add products to start tracking stock.";
      color = HEALTH_COLORS.empty;
    } else if (outOfStockCount > 0) {
      label = "Restock needed";
      copy = `${NUMBER_FORMATTER.format(lowStockCount)} at or below threshold · ${NUMBER_FORMATTER.format(
        outOfStockCount,
      )} out of stock`;
      color = HEALTH_COLORS.critical;
    } else if (lowStockCount > 0) {
      label = "Needs attention";
      copy = `${NUMBER_FORMATTER.format(lowStockCount)} low-stock ${pluralize(lowStockCount, "product")}`;
      color = HEALTH_COLORS.warning;
    }

    elements.healthValue.textContent = `${healthPercentage}%`;
    elements.healthLabel.textContent = label;
    elements.healthCopy.textContent = copy;
    elements.healthCopy.style.color = color.accent;
    elements.healthRing.style.background = `conic-gradient(from -90deg, ${color.accent} 0 ${healthPercentage}%, rgba(255, 255, 255, 0.14) ${healthPercentage}% 100%)`;
    elements.healthRing.style.boxShadow = `0 0 24px ${color.glow}`;
  }

  function getOrderProductSummary(order) {
    const firstItem = order.items[0];

    if (order.items.length === 1) {
      return firstItem.name;
    }

    return `${firstItem.name} +${order.items.length - 1} more`;
  }

  function renderRecentOrders(orders) {
    const recentOrders = orders.slice(0, 5);
    const hasOrders = recentOrders.length > 0;

    elements.recentOrdersWrap.hidden = !hasOrders;
    elements.recentOrdersEmpty.hidden = hasOrders;

    if (!hasOrders) {
      elements.recentOrdersBody.replaceChildren();
      return;
    }

    elements.recentOrdersBody.innerHTML = recentOrders
      .map((order) => {
        const status = STATUS_META[order.status] || STATUS_META.pending;
        const createdAt = new Date(order.createdAt);
        const dateLabel = Number.isNaN(createdAt.getTime()) ? "Unknown date" : DATE_FORMATTER.format(createdAt);
        const dateTimeLabel = Number.isNaN(createdAt.getTime()) ? "Unknown date" : DATETIME_FORMATTER.format(createdAt);
        const avatarClass = getClassFromHash(order.customerName, AVATAR_CLASSES);

        return `
          <tr>
            <td class="order-id">#${escapeHtml(order.id)}</td>
            <td>
              <span class="customer">
                <span class="customer-avatar ${avatarClass}" aria-hidden="true">${escapeHtml(
                  getInitials(order.customerName),
                )}</span>
                ${escapeHtml(order.customerName)}
              </span>
            </td>
            <td class="col-product">${escapeHtml(getOrderProductSummary(order))}</td>
            <td class="col-date" title="${escapeHtml(dateTimeLabel)}">${escapeHtml(dateLabel)}</td>
            <td class="order-amount">${escapeHtml(CURRENCY_FORMATTER.format(order.total))}</td>
            <td><span class="status ${status.className}">${escapeHtml(status.label)}</span></td>
          </tr>
        `;
      })
      .join("");
  }

  function renderTopProducts(completedOrders, products) {
    const topProducts = getTopSellingProducts(completedOrders, products);
    const hasProducts = topProducts.length > 0;

    elements.topProductsTag.hidden = !hasProducts;
    elements.topProductsList.hidden = !hasProducts;
    elements.topProductsEmpty.hidden = hasProducts;

    if (!hasProducts) {
      elements.topProductsTag.textContent = "";
      elements.topProductsList.replaceChildren();
      return;
    }

    elements.topProductsTag.textContent = `Top ${topProducts.length}`;
    elements.topProductsList.innerHTML = topProducts
      .map((product) => {
        const thumbnailClass = getClassFromHash(product.name, THUMBNAIL_CLASSES);
        const initials = getInitials(product.name);

        return `
          <article class="product-item">
            <span class="product-thumb ${thumbnailClass}" aria-hidden="true">${escapeHtml(initials)}</span>
            <div class="product-info">
              <div class="product-info__row">
                <span class="product-name" title="${escapeHtml(product.name)}">${escapeHtml(product.name)}</span>
                <strong class="product-revenue" title="${escapeHtml(
                  CURRENCY_FORMATTER.format(product.revenue),
                )}">${escapeHtml(CURRENCY_COMPACT_FORMATTER.format(product.revenue))}</strong>
              </div>
              <div class="product-info__meta">
                <span>${NUMBER_FORMATTER.format(product.units)} sold &middot; ${escapeHtml(product.category)}</span>
                <span>${product.percentage}%</span>
              </div>
              <div class="progress" role="img" aria-label="${product.percentage}% of top seller volume">
                <span style="width: ${product.percentage}%"></span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderDataStatus() {
    const isAvailable = storage.isAvailable();
    elements.dataStatus.textContent = isAvailable ? "Live LocalStorage data" : "LocalStorage is unavailable";
  }

  function renderDashboard() {
    const products = loadProducts();
    const orders = loadOrders();
    const completedOrders = orders.filter((order) => order.status === "completed");

    renderStats(products, orders);
    renderRecentOrders(orders);
    renderTopProducts(completedOrders, products);
    renderDataStatus();
  }

  function handleStorageChange(event) {
    if (event.key === null || event.key === storage.PRODUCTS_KEY || event.key === storage.ORDERS_KEY) {
      renderDashboard();
    }
  }

  window.addEventListener(storage.PRODUCTS_CHANGED_EVENT, renderDashboard);
  window.addEventListener(storage.ORDERS_CHANGED_EVENT, renderDashboard);
  window.addEventListener("storage", handleStorageChange);

  renderDashboard();
})();

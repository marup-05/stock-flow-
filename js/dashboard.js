/* ==========================================================================
   StockFlow - Dashboard module
   Renders live LocalStorage metrics, revenue, order status, stock attention,
   recent orders, and top-selling products.
   ========================================================================== */

(() => {
  "use strict";

  const storage = window.StockFlowStorage;
  const dashboardPage = document.getElementById("dashboard");

  if (!storage || !dashboardPage) {
    return;
  }

  const elements = {
    statsGrid: dashboardPage.querySelector(".stats-grid"),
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
    revenueRange: document.getElementById("dashboardRevenueRange"),
    revenueChart: document.getElementById("dashboardRevenueChart"),
    revenueSkeleton: document.getElementById("dashboardRevenueSkeleton"),
    orderStatusTag: document.getElementById("dashboardOrderStatusTag"),
    orderStatusChart: document.getElementById("dashboardOrderStatusChart"),
    orderStatusSkeleton: document.getElementById("dashboardOrderStatusSkeleton"),
    lowStockList: document.getElementById("dashboardLowStockList"),
    lowStockSkeleton: document.getElementById("dashboardLowStockSkeleton"),
    lowStockEmpty: document.getElementById("dashboardLowStockEmpty"),
    lowStockEmptyTitle: document.getElementById("dashboardLowStockEmptyTitle"),
    lowStockEmptyText: document.getElementById("dashboardLowStockEmptyText"),
    recentOrdersWrap: document.getElementById("dashboardRecentOrdersWrap"),
    recentOrdersBody: document.getElementById("dashboardRecentOrdersBody"),
    recentOrdersEmpty: document.getElementById("dashboardRecentOrdersEmpty"),
    topProductsTag: document.getElementById("dashboardTopProductsTag"),
    topProductsList: document.getElementById("dashboardTopProductsList"),
    topProductsSkeleton: document.getElementById("dashboardTopProductsSkeleton"),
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
  const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });
  const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
  });
  const STATUS_META = {
    pending: { label: "Pending", className: "status--pending" },
    processing: { label: "Processing", className: "status--processing" },
    shipped: { label: "Shipped", className: "status--shipped" },
    completed: { label: "Completed", className: "status--delivered" },
    cancelled: { label: "Cancelled", className: "status--cancelled" },
  };
  const STATUS_ORDER = ["pending", "processing", "shipped", "completed", "cancelled"];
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

  let hasStarted = false;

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
    const sku = typeof rawProduct.sku === "string" ? rawProduct.sku.trim().toUpperCase() : "";
    const category = typeof rawProduct.category === "string" ? rawProduct.category.trim() : "";
    const price = Number(rawProduct.price);
    const stock = Number(rawProduct.stock);
    const threshold = Number(rawProduct.threshold);

    if (
      !name ||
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
      sku,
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

  function getNonCancelledOrders(orders) {
    return orders.filter((order) => order.status !== "cancelled");
  }

  function getRevenueFromOrders(orders) {
    const total = orders.reduce(
      (orderTotal, order) => orderTotal + order.items.reduce((itemTotal, item) => itemTotal + item.lineTotal, 0),
      0,
    );

    return roundCurrency(total);
  }

  function startOfDay(date) {
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);
    return day;
  }

  function getDateKey(date) {
    const day = new Date(date);
    return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(
      day.getDate(),
    ).padStart(2, "0")}`;
  }

  function getRevenueLastSevenDays(orders) {
    const today = startOfDay(new Date());
    const days = [];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(today);
      date.setDate(today.getDate() - offset);
      days.push({
        date,
        key: getDateKey(date),
        revenue: 0,
        orders: 0,
      });
    }

    const daysByKey = new Map(days.map((day) => [day.key, day]));
    const eligibleOrders = getRevenueEligibleOrders(orders);

    eligibleOrders.forEach((order) => {
      const bucket = daysByKey.get(getDateKey(new Date(order.createdAt)));

      if (!bucket) {
        return;
      }

      bucket.revenue = roundCurrency(
        bucket.revenue + order.items.reduce((total, item) => total + item.lineTotal, 0),
      );
      bucket.orders += 1;
    });

    return days;
  }

  function formatDateRange(startDate, endDate) {
    return `${MONTH_DAY_FORMATTER.format(startDate)} – ${MONTH_DAY_FORMATTER.format(endDate)}`;
  }

  function getStatusCounts(orders) {
    const counts = Object.fromEntries(STATUS_ORDER.map((status) => [status, 0]));

    orders.forEach((order) => {
      if (Object.prototype.hasOwnProperty.call(counts, order.status)) {
        counts[order.status] += 1;
      }
    });

    return counts;
  }

  function getTopSellingProducts(orders, products) {
    const productsById = new Map(products.map((product) => [product.id, product]));
    const productsByName = new Map(products.map((product) => [product.name.toLowerCase(), product]));
    const productTotals = new Map();

    orders.forEach((order) => {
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

  function hideSkeletons() {
    elements.revenueSkeleton.hidden = true;
    elements.orderStatusSkeleton.hidden = true;
    elements.lowStockSkeleton.hidden = true;
    elements.topProductsSkeleton.hidden = true;
    elements.statsGrid.classList.remove("is-loading");
    elements.statsGrid.setAttribute("aria-busy", "false");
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

  function renderRevenueChart(orders) {
    const days = getRevenueLastSevenDays(orders);
    const totalRevenue = roundCurrency(days.reduce((total, day) => total + day.revenue, 0));
    const averageRevenue = roundCurrency(totalRevenue / days.length);
    const maxRevenue = days.reduce((highest, day) => Math.max(highest, day.revenue), 0);
    const dateRange = formatDateRange(days[0].date, days[days.length - 1].date);

    elements.revenueRange.textContent = dateRange;
    elements.revenueChart.innerHTML = `
      <div class="revenue-chart">
        <div class="revenue-chart__summary">
          <div class="revenue-chart__summary-item">
            <span class="revenue-chart__summary-label">7-day revenue</span>
            <strong class="revenue-chart__summary-value">${escapeHtml(CURRENCY_FORMATTER.format(totalRevenue))}</strong>
          </div>
          <div class="revenue-chart__summary-item revenue-chart__summary-item--right">
            <span class="revenue-chart__summary-label">Average / day</span>
            <strong class="revenue-chart__summary-value">${escapeHtml(
              CURRENCY_FORMATTER.format(averageRevenue),
            )}</strong>
          </div>
        </div>

        <div class="revenue-chart__plot" aria-label="Daily revenue for ${escapeHtml(dateRange)}">
          ${days
            .map((day, index) => {
              const isToday = index === days.length - 1;
              const height = maxRevenue > 0 && day.revenue > 0 ? Math.max(3, (day.revenue / maxRevenue) * 100) : 0;
              const orderLabel = `${NUMBER_FORMATTER.format(day.orders)} ${pluralize(day.orders, "order")}`;
              const dayLabel = isToday ? "Today" : WEEKDAY_FORMATTER.format(day.date);
              const longDate = DATE_FORMATTER.format(day.date);
              const ariaLabel = `${longDate}: ${CURRENCY_FORMATTER.format(day.revenue)} from ${orderLabel}`;

              return `
                <div class="revenue-bar${day.revenue > 0 ? " has-value" : ""}${
                  isToday ? " is-today" : ""
                }" role="group" aria-label="${escapeHtml(ariaLabel)}" title="${escapeHtml(ariaLabel)}">
                  <span class="revenue-bar__value" aria-hidden="true">${
                    day.revenue > 0 ? escapeHtml(CURRENCY_COMPACT_FORMATTER.format(day.revenue)) : ""
                  }</span>
                  <span class="revenue-bar__track" aria-hidden="true">
                    <span class="revenue-bar__fill" style="--bar-height: ${height.toFixed(2)}%"></span>
                  </span>
                  <span class="revenue-bar__label" aria-hidden="true">${escapeHtml(dayLabel)}</span>
                  <span class="revenue-bar__date" aria-hidden="true">${escapeHtml(
                    MONTH_DAY_FORMATTER.format(day.date),
                  )}</span>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `;
    elements.revenueChart.hidden = false;
    elements.revenueSkeleton.hidden = true;
  }

  function renderOrderStatusChart(orders) {
    const counts = getStatusCounts(orders);
    const total = orders.length;
    let cumulative = 0;
    const segments = STATUS_ORDER.map((status) => {
      const count = counts[status];
      const percentage = total > 0 ? (count / total) * 100 : 0;
      const segment = {
        status,
        count,
        percentage,
        offset: cumulative,
      };

      cumulative += percentage;
      return segment;
    });

    elements.orderStatusTag.textContent = `${NUMBER_FORMATTER.format(total)} ${pluralize(total, "order")}`;
    elements.orderStatusChart.innerHTML = `
      <div class="donut-chart">
        <div class="donut-chart__visual">
          <svg class="donut" viewBox="0 0 120 120" role="img" aria-label="${escapeHtml(
            total > 0
              ? `${NUMBER_FORMATTER.format(total)} ${pluralize(total, "order")} across five statuses`
              : "No orders to summarize",
          )}">
            <circle class="donut__track" cx="60" cy="60" r="46" fill="none" stroke-width="14"></circle>
            ${segments
              .filter((segment) => segment.count > 0)
              .map(
                (segment) => `
                  <circle
                    class="donut__segment donut__segment--${segment.status}"
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke-width="14"
                    pathLength="100"
                    stroke-dasharray="${segment.percentage.toFixed(3)} ${(100 - segment.percentage).toFixed(3)}"
                    stroke-dashoffset="${(-segment.offset).toFixed(3)}"
                    transform="rotate(-90 60 60)"
                  ></circle>
                `,
              )
              .join("")}
          </svg>
          <div class="donut-chart__center">
            <strong>${NUMBER_FORMATTER.format(total)}</strong>
            <span>${pluralize(total, "order")}</span>
          </div>
        </div>

        <ul class="donut-legend" aria-label="Order status breakdown">
          ${segments
            .map(
              (segment) => `
                <li class="donut-legend__item">
                  <span class="donut-legend__dot donut-legend__dot--${segment.status}" aria-hidden="true"></span>
                  <span class="donut-legend__label">${escapeHtml(STATUS_META[segment.status].label)}</span>
                  <span class="donut-legend__count">${NUMBER_FORMATTER.format(segment.count)}</span>
                  <span class="donut-legend__percentage">${Math.round(segment.percentage)}%</span>
                </li>
              `,
            )
            .join("")}
        </ul>
      </div>
    `;
    elements.orderStatusChart.hidden = false;
    elements.orderStatusSkeleton.hidden = true;
  }

  function renderLowStock(products) {
    const lowStockProducts = getLowStockProducts(products).sort((first, second) => {
      if (first.stock !== second.stock) {
        return first.stock - second.stock;
      }

      if (first.threshold !== second.threshold) {
        return first.threshold - second.threshold;
      }

      return first.name.localeCompare(second.name);
    });

    elements.lowStockSkeleton.hidden = true;

    if (lowStockProducts.length === 0) {
      elements.lowStockList.hidden = true;
      elements.lowStockList.replaceChildren();
      elements.lowStockEmpty.hidden = false;

      if (products.length === 0) {
        elements.lowStockEmptyTitle.textContent = "No products to monitor";
        elements.lowStockEmptyText.textContent =
          "Add products to your catalog and low-stock items will appear here.";
      } else {
        elements.lowStockEmptyTitle.textContent = "All products are healthy";
        elements.lowStockEmptyText.textContent = "No items are at or below their reorder threshold.";
      }

      return;
    }

    elements.lowStockEmpty.hidden = true;
    elements.lowStockList.hidden = false;
    elements.lowStockList.innerHTML = lowStockProducts
      .map((product) => {
        const state = product.stock === 0 ? "out" : "low";
        const stateLabel = state === "out" ? "Out of stock" : "Low stock";
        const skuLabel = product.sku || "No SKU";

        return `
          <article class="attention-item attention-item--${state}">
            <span class="attention-item__marker attention-item__marker--${state}" aria-hidden="true">
              <strong>${NUMBER_FORMATTER.format(product.stock)}</strong>
              <small>left</small>
            </span>
            <div class="attention-item__body">
              <div class="attention-item__top">
                <span class="attention-item__name" title="${escapeHtml(product.name)}">${escapeHtml(
                  product.name,
                )}</span>
                <span class="stock-badge stock-badge--${state}">${stateLabel}</span>
              </div>
              <div class="attention-item__meta">
                <span class="attention-item__sku">${escapeHtml(skuLabel)}</span>
                <span>Threshold ${NUMBER_FORMATTER.format(product.threshold)}</span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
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

  function renderTopProducts(orders, products) {
    const topProducts = getTopSellingProducts(orders, products);
    const hasProducts = topProducts.length > 0;

    elements.topProductsSkeleton.hidden = true;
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

    hideSkeletons();
    hasStarted = true;

    renderStats(products, orders);
    renderRevenueChart(orders);
    renderOrderStatusChart(orders);
    renderLowStock(products);
    renderRecentOrders(orders);
    renderTopProducts(getNonCancelledOrders(orders), products);
    renderDataStatus();
  }

  function startDashboard() {
    if (hasStarted) {
      return;
    }

    hasStarted = true;

    // Let the static skeleton paint for one frame before showing live data.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(renderDashboard);
    });
  }

  function handleStorageChange(event) {
    if (event.key === null || event.key === storage.PRODUCTS_KEY || event.key === storage.ORDERS_KEY) {
      renderDashboard();
    }
  }

  window.addEventListener(storage.PRODUCTS_CHANGED_EVENT, renderDashboard);
  window.addEventListener(storage.ORDERS_CHANGED_EVENT, renderDashboard);
  window.addEventListener("storage", handleStorageChange);
  window.addEventListener("stockflow:route-changed", (event) => {
    if (event.detail && event.detail.route === "dashboard") {
      startDashboard();
    }
  });

  if (window.location.hash === "" || window.location.hash === "#dashboard") {
    startDashboard();
  }
})();

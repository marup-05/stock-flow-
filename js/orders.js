/* ==========================================================================
   StockFlow - Orders module
   Creates customer orders, updates product stock, records inventory history,
   and manages safe order status and cancellation flows.
   ========================================================================== */

(() => {
  "use strict";

  const storage = window.StockFlowStorage;
  const ordersPage = document.getElementById("orders");

  if (!storage || !ordersPage) {
    return;
  }

  const elements = {
    // Summary
    metrics: {
      total: document.getElementById("ordersMetricTotal"),
      pending: document.getElementById("ordersMetricPending"),
      completed: document.getElementById("ordersMetricCompleted"),
      revenue: document.getElementById("ordersMetricRevenue"),
    },

    // Catalog
    toolbar: document.getElementById("ordersToolbar"),
    tableWrap: document.getElementById("ordersTableWrap"),
    tableSkeleton: document.getElementById("ordersTableSkeleton"),
    tableBody: document.getElementById("ordersTableBody"),
    search: document.getElementById("orderSearch"),
    statusFilter: document.getElementById("orderStatusFilter"),
    clearFilters: document.getElementById("orderClearFilters"),
    empty: document.getElementById("ordersEmpty"),
    emptyTitle: document.getElementById("ordersEmptyTitle"),
    emptyText: document.getElementById("ordersEmptyText"),
    emptyCreate: document.getElementById("ordersEmptyCreate"),
    emptyManage: document.getElementById("ordersEmptyManage"),
    emptyClear: document.getElementById("ordersEmptyClear"),
    countLabel: document.getElementById("orderCountLabel"),
    storageStatus: document.getElementById("ordersStorageStatus"),
    storageStatusText: document.getElementById("ordersStorageStatusText"),

    // Create order dialog
    createDialog: document.getElementById("createOrderDialog"),
    createForm: document.getElementById("createOrderForm"),
    customerName: document.getElementById("orderCustomerName"),
    customerError: document.getElementById("orderCustomerError"),
    orderLines: document.getElementById("orderLines"),
    lineCount: document.getElementById("orderLineCount"),
    formEmpty: document.getElementById("orderFormEmpty"),
    addLine: document.getElementById("addOrderLine"),
    itemsError: document.getElementById("orderItemsError"),
    formSubtotal: document.getElementById("orderFormSubtotal"),
    formTotal: document.getElementById("orderFormTotal"),
    submitButton: document.getElementById("orderSubmitButton"),

    // Order details dialog
    detailsDialog: document.getElementById("orderDetailsDialog"),
    detailsTitle: document.getElementById("orderDetailsTitle"),
    detailsMeta: document.getElementById("orderDetailsMeta"),
    detailsCustomer: document.getElementById("orderDetailsCustomer"),
    detailsStatus: document.getElementById("orderDetailsStatus"),
    detailsCreated: document.getElementById("orderDetailsCreated"),
    detailsTotal: document.getElementById("orderDetailsTotal"),
    detailsItemCount: document.getElementById("orderDetailsItemCount"),
    detailsItemsBody: document.getElementById("orderDetailsItemsBody"),
    detailsSubtotal: document.getElementById("orderDetailsSubtotal"),
    detailsTotalValue: document.getElementById("orderDetailsTotalValue"),
    detailsNote: document.getElementById("orderDetailsNote"),
    detailsCancelButton: document.getElementById("orderDetailsCancelButton"),

    // Cancel dialog
    cancelDialog: document.getElementById("cancelOrderDialog"),
    cancelOrderId: document.getElementById("cancelOrderId"),
    cancelKeepButton: document.getElementById("cancelOrderKeepButton"),
    cancelConfirmButton: document.getElementById("cancelOrderConfirmButton"),

    // Feedback
    toastRegion: document.getElementById("toastRegion"),
  };

  const requiredElements = [
    elements.metrics.total,
    elements.metrics.pending,
    elements.metrics.completed,
    elements.metrics.revenue,
    elements.toolbar,
    elements.tableWrap,
    elements.tableSkeleton,
    elements.tableBody,
    elements.search,
    elements.statusFilter,
    elements.clearFilters,
    elements.empty,
    elements.emptyTitle,
    elements.emptyText,
    elements.emptyCreate,
    elements.emptyManage,
    elements.emptyClear,
    elements.countLabel,
    elements.storageStatus,
    elements.storageStatusText,
    elements.createDialog,
    elements.createForm,
    elements.customerName,
    elements.customerError,
    elements.orderLines,
    elements.lineCount,
    elements.formEmpty,
    elements.addLine,
    elements.itemsError,
    elements.formSubtotal,
    elements.formTotal,
    elements.submitButton,
    elements.detailsDialog,
    elements.detailsTitle,
    elements.detailsMeta,
    elements.detailsCustomer,
    elements.detailsStatus,
    elements.detailsCreated,
    elements.detailsTotal,
    elements.detailsItemCount,
    elements.detailsItemsBody,
    elements.detailsSubtotal,
    elements.detailsTotalValue,
    elements.detailsNote,
    elements.detailsCancelButton,
    elements.cancelDialog,
    elements.cancelOrderId,
    elements.cancelKeepButton,
    elements.cancelConfirmButton,
    elements.toastRegion,
  ];

  if (requiredElements.some((element) => !element)) {
    return;
  }

  const CURRENCY_FORMATTER = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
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
  const AVATAR_CLASSES = ["avatar--indigo", "avatar--cyan", "avatar--amber", "avatar--green", "avatar--rose"];
  const HTML_ESCAPES = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  const ORDER_STATUS_META = {
    pending: { label: "Pending", statusClass: "status--pending", selectClass: "order-status-wrap--pending" },
    processing: {
      label: "Processing",
      statusClass: "status--processing",
      selectClass: "order-status-wrap--processing",
    },
    shipped: { label: "Shipped", statusClass: "status--shipped", selectClass: "order-status-wrap--shipped" },
    completed: {
      label: "Completed",
      statusClass: "status--delivered",
      selectClass: "order-status-wrap--completed",
    },
    cancelled: {
      label: "Cancelled",
      statusClass: "status--cancelled",
      selectClass: "order-status-wrap--cancelled",
    },
  };
  const UPDATABLE_STATUSES = ["pending", "processing", "shipped", "completed"];

  let orders = loadOrders();
  let products = loadProducts();
  let lineSequence = 0;
  let pendingCancelOrderId = null;
  let currentDetailsOrderId = null;
  let hasInitialized = false;

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
  }

  function roundCurrency(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function createEntityId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return `${prefix}_${window.crypto.randomUUID()}`;
    }

    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function createOrderCode(usedIds) {
    const existingIds = usedIds || new Set(orders.map((order) => order.id));
    let code = "";
    let attempts = 0;

    do {
      let suffix = "";

      if (window.crypto && typeof window.crypto.randomUUID === "function") {
        suffix = window.crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
      } else {
        suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase().slice(-8);
      }

      code = `SF-${suffix}`;
      attempts += 1;
    } while (existingIds.has(code) && attempts < 25);

    if (existingIds.has(code)) {
      code = `SF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    }

    existingIds.add(code);
    return code;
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
      id: storedId || createEntityId("prd"),
      name,
      sku: sku.toUpperCase(),
      category,
      price: roundCurrency(Math.max(0, price)),
      stock: Math.max(0, Math.round(stock)),
      threshold: Math.max(0, Math.round(threshold)),
    };
  }

  function loadProducts() {
    const seenIds = new Set();
    const normalizedProducts = [];

    storage.getProducts().forEach((rawProduct) => {
      const product = normalizeProduct(rawProduct);

      if (!product) {
        return;
      }

      while (seenIds.has(product.id)) {
        product.id = createEntityId("prd");
      }

      seenIds.add(product.id);
      normalizedProducts.push(product);
    });

    return normalizedProducts;
  }

  function normalizeOrderItem(rawItem) {
    if (!rawItem || typeof rawItem !== "object") {
      return null;
    }

    const productId = typeof rawItem.productId === "string" ? rawItem.productId.trim() : "";
    const name = typeof rawItem.name === "string" ? rawItem.name.trim() : "";
    const sku = typeof rawItem.sku === "string" ? rawItem.sku.trim().toUpperCase() : "";
    const quantity = Number(rawItem.quantity);
    const unitPrice = Number(rawItem.unitPrice);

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

    const roundedPrice = roundCurrency(unitPrice);

    return {
      productId,
      name,
      sku,
      quantity,
      unitPrice: roundedPrice,
      lineTotal: roundCurrency(roundedPrice * quantity),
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
    const status = ORDER_STATUS_META[normalizedStatus] ? normalizedStatus : "pending";
    const createdDate = new Date(rawOrder.createdAt);
    const updatedDate = new Date(rawOrder.updatedAt);
    const cancelledDate = new Date(rawOrder.cancelledAt);

    if (!id || !customerName || items.length === 0 || Number.isNaN(createdDate.getTime())) {
      return null;
    }

    const subtotal = roundCurrency(items.reduce((total, item) => total + item.lineTotal, 0));

    return {
      id,
      customerName,
      items,
      subtotal,
      total: subtotal,
      status,
      createdAt: createdDate.toISOString(),
      updatedAt: Number.isNaN(updatedDate.getTime()) ? createdDate.toISOString() : updatedDate.toISOString(),
      cancelledAt: Number.isNaN(cancelledDate.getTime()) ? "" : cancelledDate.toISOString(),
      stockRestored: status === "cancelled" ? true : Boolean(rawOrder.stockRestored),
    };
  }

  function loadOrders() {
    const seenIds = new Set();
    const normalizedOrders = [];

    storage.getOrders().forEach((rawOrder) => {
      const order = normalizeOrder(rawOrder);

      if (!order) {
        return;
      }

      if (seenIds.has(order.id)) {
        order.id = createOrderCode(seenIds);
      }

      seenIds.add(order.id);
      normalizedOrders.push(order);
    });

    return normalizedOrders.sort((first, second) => {
      const dateDifference = new Date(second.createdAt) - new Date(first.createdAt);
      return dateDifference || second.id.localeCompare(first.id);
    });
  }

  function getStatusMeta(status) {
    return ORDER_STATUS_META[status] || ORDER_STATUS_META.pending;
  }

  function getOrderUnits(order) {
    return order.items.reduce((total, item) => total + item.quantity, 0);
  }

  function getInitials(name) {
    const words = name.trim().split(/\s+/).filter(Boolean);

    if (words.length === 0) {
      return "?";
    }

    if (words.length === 1) {
      return words[0].slice(0, 2).toUpperCase();
    }

    return `${words[0].charAt(0)}${words[words.length - 1].charAt(0)}`.toUpperCase();
  }

  function getAvatarClass(name) {
    let hash = 0;

    for (let index = 0; index < name.length; index += 1) {
      hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
    }

    return AVATAR_CLASSES[hash % AVATAR_CLASSES.length];
  }

  function formatOrderDate(timestamp) {
    const parsedDate = new Date(timestamp);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Unknown date";
    }

    return DATE_FORMATTER.format(parsedDate);
  }

  function formatOrderDateTime(timestamp) {
    const parsedDate = new Date(timestamp);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Unknown date";
    }

    return DATETIME_FORMATTER.format(parsedDate);
  }

  function getVisibleOrders() {
    const searchTerm = elements.search.value.trim().toLowerCase().replace(/^#/, "");
    const selectedStatus = elements.statusFilter.value;

    return orders.filter((order) => {
      const matchesSearch =
        !searchTerm ||
        order.id.toLowerCase().includes(searchTerm) ||
        order.customerName.toLowerCase().includes(searchTerm);
      const matchesStatus = !selectedStatus || order.status === selectedStatus;

      return matchesSearch && matchesStatus;
    });
  }

  function hasActiveFilters() {
    return Boolean(elements.search.value.trim() || elements.statusFilter.value);
  }

  function getCurrentDetailsOrder() {
    return orders.find((order) => order.id === currentDetailsOrderId) || null;
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */
  function updateMetrics() {
    const pendingCount = orders.filter((order) => order.status === "pending").length;
    const completedCount = orders.filter((order) => order.status === "completed").length;
    const activeValue = orders
      .filter((order) => order.status !== "cancelled")
      .reduce((total, order) => total + order.total, 0);

    elements.metrics.total.textContent = NUMBER_FORMATTER.format(orders.length);
    elements.metrics.pending.textContent = NUMBER_FORMATTER.format(pendingCount);
    elements.metrics.completed.textContent = NUMBER_FORMATTER.format(completedCount);
    elements.metrics.revenue.textContent = CURRENCY_FORMATTER.format(roundCurrency(activeValue));
  }

  function statusControlTemplate(order) {
    const meta = getStatusMeta(order.status);

    if (order.status === "cancelled") {
      return `<span class="status ${meta.statusClass}">${meta.label}</span>`;
    }

    const locked = order.status === "completed";
    const options = UPDATABLE_STATUSES.map(
      (status) =>
        `<option value="${status}"${status === order.status ? " selected" : ""}>${getStatusMeta(status).label}</option>`,
    ).join("");

    return `
      <span class="order-status-wrap ${meta.selectClass}${locked ? " is-locked" : ""}">
        <span class="order-status-wrap__dot" aria-hidden="true"></span>
        <select class="order-status-select" data-action="status" data-order-id="${escapeHtml(order.id)}" aria-label="Update status for order #${escapeHtml(order.id)}"${locked ? " disabled" : ""}>
          ${options}
        </select>
        <svg class="icon order-status-wrap__chevron" aria-hidden="true"><use href="#icon-chevron-down"></use></svg>
      </span>
    `;
  }

  function orderRowTemplate(order) {
    const orderId = escapeHtml(order.id);
    const customerName = escapeHtml(order.customerName);
    const initials = escapeHtml(getInitials(order.customerName));
    const avatarClass = getAvatarClass(order.customerName);
    const itemCount = order.items.length;
    const itemLabel = itemCount === 1 ? "product" : "products";
    const unitCount = getOrderUnits(order);
    const unitLabel = unitCount === 1 ? "unit" : "units";
    const createdLabel = escapeHtml(formatOrderDate(order.createdAt));
    const total = CURRENCY_FORMATTER.format(order.total);
    const cancelled = order.status === "cancelled";
    const cancelTitle = cancelled ? "Order already cancelled" : "Cancel order";

    return `
      <tr data-order-id="${orderId}">
        <td data-label="Order"><span class="order-code">#${orderId}</span></td>
        <td data-label="Customer">
          <span class="order-customer">
            <span class="order-avatar ${avatarClass}" aria-hidden="true">${initials}</span>
            <span class="order-customer__name">${customerName}</span>
          </span>
        </td>
        <td data-label="Items">
          <span class="order-items-summary">
            <span class="order-items-summary__count">${NUMBER_FORMATTER.format(itemCount)} ${itemLabel}</span>
            <span class="order-items-summary__units">${NUMBER_FORMATTER.format(unitCount)} ${unitLabel}</span>
          </span>
        </td>
        <td data-label="Created"><time class="order-date" datetime="${escapeHtml(order.createdAt)}">${createdLabel}</time></td>
        <td data-label="Total" class="order-total">${total}</td>
        <td data-label="Status">${statusControlTemplate(order)}</td>
        <td data-label="Actions" class="order-actions-cell">
          <div class="table-actions">
            <button class="table-action" type="button" data-action="view" data-order-id="${orderId}" aria-label="View order #${orderId}" title="View order details">
              <svg class="icon" aria-hidden="true"><use href="#icon-eye"></use></svg>
            </button>
            <button class="table-action table-action--danger" type="button" data-action="cancel" data-order-id="${orderId}" aria-label="Cancel order #${orderId}" title="${cancelTitle}"${cancelled ? " disabled" : ""}>
              <svg class="icon" aria-hidden="true"><use href="#icon-ban"></use></svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }

  function renderOrders() {
    elements.tableSkeleton.hidden = true;
    hasInitialized = true;

    if (orders.length === 0) {
      elements.search.value = "";
      elements.statusFilter.value = "";
    }

    updateMetrics();

    const visibleOrders = getVisibleOrders();
    const hasOrders = orders.length > 0;
    const filtersActive = hasActiveFilters();

    elements.toolbar.hidden = !hasOrders;
    elements.clearFilters.hidden = !filtersActive;
    elements.emptyCreate.hidden = true;
    elements.emptyManage.hidden = true;
    elements.emptyClear.hidden = true;

    if (!hasOrders) {
      elements.tableBody.replaceChildren();
      elements.tableWrap.hidden = true;
      elements.empty.hidden = false;
      elements.emptyTitle.textContent = "No orders yet";
      elements.emptyText.textContent =
        "Create your first customer order. Product stock will be reduced automatically when the order is placed.";
      elements.emptyCreate.hidden = false;
      elements.emptyManage.hidden = false;
      elements.countLabel.textContent = "0 orders";
      return;
    }

    if (visibleOrders.length === 0) {
      elements.tableBody.replaceChildren();
      elements.tableWrap.hidden = true;
      elements.empty.hidden = false;
      elements.emptyTitle.textContent = "No matching orders";
      elements.emptyText.textContent =
        "Try a different order ID, customer name, or status, or clear your filters to see every order.";
      elements.emptyClear.hidden = false;
      elements.countLabel.textContent = `0 of ${NUMBER_FORMATTER.format(orders.length)} orders`;
      return;
    }

    elements.empty.hidden = true;
    elements.tableWrap.hidden = false;
    elements.tableBody.innerHTML = visibleOrders.map(orderRowTemplate).join("");

    elements.countLabel.textContent =
      visibleOrders.length === orders.length
        ? `${NUMBER_FORMATTER.format(orders.length)} ${orders.length === 1 ? "order" : "orders"}`
        : `${NUMBER_FORMATTER.format(visibleOrders.length)} of ${NUMBER_FORMATTER.format(orders.length)} orders`;
  }

  function renderOrderDetails() {
    const order = getCurrentDetailsOrder();

    if (!order) {
      closeOrderDetails();
      return;
    }

    const cancelled = order.status === "cancelled";
    const completed = order.status === "completed";

    elements.detailsTitle.textContent = `Order #${order.id}`;
    elements.detailsMeta.textContent = `Placed ${formatOrderDateTime(order.createdAt)}`;
    elements.detailsCustomer.textContent = order.customerName;
    elements.detailsStatus.innerHTML = statusControlTemplate(order);
    elements.detailsCreated.textContent = formatOrderDateTime(order.createdAt);
    elements.detailsTotal.textContent = CURRENCY_FORMATTER.format(order.total);
    elements.detailsSubtotal.textContent = CURRENCY_FORMATTER.format(order.subtotal);
    elements.detailsTotalValue.textContent = CURRENCY_FORMATTER.format(order.total);
    elements.detailsItemCount.textContent = `${NUMBER_FORMATTER.format(order.items.length)} ${
      order.items.length === 1 ? "item" : "items"
    }`;

    elements.detailsItemsBody.innerHTML = order.items
      .map((item) => {
        const productName = escapeHtml(item.name);
        const productSku = item.sku ? escapeHtml(item.sku) : "Product removed from catalog";

        return `
          <tr>
            <td data-label="Product">
              <span class="order-details-product">
                <span class="order-details-product__name">${productName}</span>
                <span class="order-details-product__sku">${productSku}</span>
              </span>
            </td>
            <td data-label="Unit price">${CURRENCY_FORMATTER.format(item.unitPrice)}</td>
            <td data-label="Qty">${NUMBER_FORMATTER.format(item.quantity)}</td>
            <td data-label="Line total">${CURRENCY_FORMATTER.format(item.lineTotal)}</td>
          </tr>
        `;
      })
      .join("");

    elements.detailsCancelButton.hidden = cancelled;
    elements.detailsNote.classList.remove("order-details__note--warning", "order-details__note--danger");

    if (cancelled) {
      elements.detailsNote.textContent = `Cancelled ${formatOrderDateTime(
        order.cancelledAt || order.updatedAt,
      )}. Its product stock has been restored.`;
      elements.detailsNote.classList.add("order-details__note--danger");
    } else if (completed) {
      elements.detailsNote.textContent =
        "This order is completed. Its status is locked and cannot be moved back to Pending. Cancelling it will restore product stock.";
      elements.detailsNote.classList.add("order-details__note--warning");
    } else {
      elements.detailsNote.textContent =
        "Changing status does not change stock. Cancelling this order restores every item quantity to inventory.";
    }
  }

  function openOrderDetails(orderId) {
    const order = orders.find((item) => item.id === orderId);

    if (!order) {
      showToast("This order no longer exists. Orders have been refreshed.", "error");
      orders = loadOrders();
      renderOrders();
      return;
    }

    currentDetailsOrderId = order.id;
    renderOrderDetails();

    if (!elements.detailsDialog.open) {
      elements.detailsDialog.showModal();
    }

    syncBodyModalState();
    window.requestAnimationFrame(() => {
      const closeButton = elements.detailsDialog.querySelector("[data-close-order-details]");
      if (closeButton) {
        closeButton.focus();
      }
    });
  }

  function closeOrderDetails() {
    if (elements.detailsDialog.open) {
      elements.detailsDialog.close();
    }
  }

  /* ------------------------------------------------------------------------
     Feedback
     ------------------------------------------------------------------------ */
  function recordActivity(type, description, details = {}) {
    const activityLog = window.StockFlowActivityLog;

    if (activityLog && typeof activityLog.log === "function") {
      activityLog.log({ type, description, ...details });
    }
  }

  function dismissToast(toast) {
    toast.classList.add("is-leaving");
    window.setTimeout(() => toast.remove(), 180);
  }

  function showToast(message, type = "success") {
    const toast = document.createElement("div");
    const iconId = type === "error" ? "icon-alert" : "icon-check-circle";

    toast.className = `toast toast--${type}`;
    toast.setAttribute("role", type === "error" ? "alert" : "status");
    toast.innerHTML = `
      <svg class="icon toast__icon" aria-hidden="true"><use href="#${iconId}"></use></svg>
      <span class="toast__message"></span>
      <button class="toast__close" type="button" aria-label="Dismiss notification">
        <svg class="icon" aria-hidden="true"><use href="#icon-close"></use></svg>
      </button>
    `;
    toast.querySelector(".toast__message").textContent = message;
    toast.querySelector(".toast__close").addEventListener("click", () => dismissToast(toast));

    while (elements.toastRegion.children.length >= 4) {
      elements.toastRegion.firstElementChild.remove();
    }

    elements.toastRegion.append(toast);
    window.setTimeout(() => {
      if (toast.isConnected) {
        dismissToast(toast);
      }
    }, 4200);
  }

  function syncBodyModalState() {
    const hasOpenDialog = Boolean(document.querySelector("dialog[open]"));
    document.body.classList.toggle("modal-open", hasOpenDialog);
  }

  /* ------------------------------------------------------------------------
     Create order form
     ------------------------------------------------------------------------ */
  function getOrderLines() {
    return Array.from(elements.orderLines.querySelectorAll("[data-order-line]"));
  }

  function getSelectedProductIds() {
    return new Set(
      getOrderLines()
        .map((line) => line.querySelector("[data-order-product]").value)
        .filter(Boolean),
    );
  }

  function findProductForLine(line) {
    const select = line.querySelector("[data-order-product]");
    return products.find((product) => product.id === select.value) || null;
  }

  function parseLineQuantity(line) {
    const input = line.querySelector("[data-order-quantity]");
    const rawValue = input.value.trim();
    const quantity = Number(rawValue);

    return {
      rawValue,
      quantity,
      isValid: Boolean(rawValue) && Number.isInteger(quantity) && quantity > 0,
    };
  }

  function getLineTotal(line) {
    const product = findProductForLine(line);
    const parsedQuantity = parseLineQuantity(line);

    if (!product || !parsedQuantity.isValid) {
      return 0;
    }

    return roundCurrency(product.price * parsedQuantity.quantity);
  }

  function updateLineTotal(line) {
    const totalElement = line.querySelector("[data-line-total]");
    const lineTotal = getLineTotal(line);
    totalElement.textContent = CURRENCY_FORMATTER.format(lineTotal);
    return lineTotal;
  }

  function updateFormTotals() {
    const subtotal = roundCurrency(getOrderLines().reduce((total, line) => total + updateLineTotal(line), 0));
    const selectedCount = getOrderLines().filter((line) => findProductForLine(line)).length;

    elements.formSubtotal.textContent = CURRENCY_FORMATTER.format(subtotal);
    elements.formTotal.textContent = CURRENCY_FORMATTER.format(subtotal);
    elements.lineCount.textContent = `${NUMBER_FORMATTER.format(selectedCount)} ${
      selectedCount === 1 ? "item" : "items"
    }`;
  }

  function updateFormControls() {
    const lines = getOrderLines();
    const selectedIds = getSelectedProductIds();
    const canAddProduct = products.some((product) => product.stock > 0 && !selectedIds.has(product.id));

    elements.addLine.disabled = !canAddProduct;
    elements.submitButton.disabled = lines.length === 0;

    lines.forEach((line) => {
      const removeButton = line.querySelector("[data-remove-order-line]");
      removeButton.disabled = lines.length <= 1;
    });
  }

  function refreshProductOptions() {
    const lines = getOrderLines();
    const selectedByLine = lines.map((line) => line.querySelector("[data-order-product]").value);

    lines.forEach((line, lineIndex) => {
      const select = line.querySelector("[data-order-product]");
      const currentValue = select.value;
      const usedByOtherLines = new Set(
        selectedByLine.filter((productId, otherIndex) => otherIndex !== lineIndex && productId),
      );

      select.replaceChildren(new Option("Select a product", ""));

      products
        .filter((product) => product.stock > 0 || product.id === currentValue)
        .forEach((product) => {
          const option = new Option(
            `${product.name} · ${product.sku} — ${NUMBER_FORMATTER.format(product.stock)} in stock`,
            product.id,
          );
          option.disabled = usedByOtherLines.has(product.id);
          select.append(option);
        });

      select.value = currentValue;

      if (select.value !== currentValue) {
        select.value = "";
      }
    });
  }

  function syncLineProduct(line) {
    const product = findProductForLine(line);
    const priceElement = line.querySelector("[data-unit-price]");
    const quantityInput = line.querySelector("[data-order-quantity]");

    priceElement.textContent = CURRENCY_FORMATTER.format(product ? product.price : 0);

    if (product) {
      quantityInput.max = String(product.stock);
    } else {
      quantityInput.removeAttribute("max");
    }
  }

  function setLineError(line, field, message) {
    const errorElement = line.querySelector(field === "product" ? "[data-product-error]" : "[data-quantity-error]");
    const control =
      field === "product"
        ? line.querySelector("[data-order-product]")
        : line.querySelector("[data-order-quantity]");

    errorElement.textContent = message;

    if (message) {
      control.setAttribute("aria-invalid", "true");
    } else {
      control.removeAttribute("aria-invalid");
    }
  }

  function clearLineErrors(line) {
    setLineError(line, "product", "");
    setLineError(line, "quantity", "");
  }

  function clearOrderFormErrors() {
    elements.customerError.textContent = "";
    elements.customerName.removeAttribute("aria-invalid");
    elements.itemsError.textContent = "";
    getOrderLines().forEach(clearLineErrors);
  }

  function addOrderLine() {
    const selectedIds = getSelectedProductIds();
    const product = products.find((item) => item.stock > 0 && !selectedIds.has(item.id));

    if (!product) {
      return null;
    }

    lineSequence += 1;

    const line = document.createElement("div");
    line.className = "order-line";
    line.setAttribute("data-order-line", "");
    line.innerHTML = `
      <div class="order-line__field order-line__field--product">
        <label class="order-line__label" for="orderProduct_${lineSequence}">Product</label>
        <div class="select-wrap">
          <select class="order-line__select" id="orderProduct_${lineSequence}" data-order-product>
            <option value="">Select a product</option>
          </select>
          <svg class="icon select-wrap__chevron" aria-hidden="true"><use href="#icon-chevron-down"></use></svg>
        </div>
        <span class="form-field__error" data-product-error></span>
      </div>
      <div class="order-line__field order-line__field--qty">
        <label class="order-line__label" for="orderQuantity_${lineSequence}">Quantity</label>
        <input class="form-input order-line__input" type="number" id="orderQuantity_${lineSequence}" min="1" step="1" inputmode="numeric" value="1" data-order-quantity />
        <span class="form-field__error" data-quantity-error></span>
      </div>
      <div class="order-line__field order-line__field--price">
        <span class="order-line__label">Unit price</span>
        <span class="order-line__value" data-unit-price>$0.00</span>
      </div>
      <div class="order-line__field order-line__field--total">
        <span class="order-line__label">Line total</span>
        <span class="order-line__value order-line__value--strong" data-line-total>$0.00</span>
      </div>
      <button class="order-line__remove" type="button" data-remove-order-line aria-label="Remove product from order" title="Remove product">
        <svg class="icon" aria-hidden="true"><use href="#icon-close"></use></svg>
      </button>
    `;

    elements.orderLines.append(line);

    const select = line.querySelector("[data-order-product]");
    refreshProductOptions();
    select.value = product.id;
    syncLineProduct(line);
    updateFormTotals();
    updateFormControls();

    return line;
  }

  function removeOrderLine(line) {
    const lines = getOrderLines();

    if (lines.length <= 1) {
      return;
    }

    line.remove();
    refreshProductOptions();
    getOrderLines().forEach(syncLineProduct);
    updateFormTotals();
    updateFormControls();
    elements.addLine.focus();
  }

  function openCreateOrderDialog() {
    products = loadProducts();
    elements.createForm.reset();
    elements.orderLines.replaceChildren();
    lineSequence = 0;
    clearOrderFormErrors();

    const availableProducts = products.filter((product) => product.stock > 0);
    elements.formEmpty.hidden = availableProducts.length > 0;
    elements.addLine.hidden = availableProducts.length === 0;
    elements.submitButton.disabled = availableProducts.length === 0;
    updateFormTotals();

    if (availableProducts.length > 0) {
      addOrderLine();
    } else {
      updateFormControls();
    }

    if (!elements.createDialog.open) {
      elements.createDialog.showModal();
    }

    syncBodyModalState();
    window.requestAnimationFrame(() => {
      if (availableProducts.length > 0) {
        elements.customerName.focus();
      } else {
        const closeButton = elements.createDialog.querySelector("[data-close-order-dialog]");
        if (closeButton) {
          closeButton.focus();
        }
      }
    });
  }

  function closeCreateOrderDialog() {
    if (elements.createDialog.open) {
      elements.createDialog.close();
    }
  }

  function handleCreateOrderSubmit(event) {
    event.preventDefault();

    if (elements.submitButton.disabled) {
      return;
    }

    clearOrderFormErrors();

    const customerName = elements.customerName.value.trim();
    const latestOrders = loadOrders();
    const latestProducts = loadProducts();
    const lines = getOrderLines();
    const selectedIds = new Set();
    const orderItems = [];
    let isValid = true;

    orders = latestOrders;
    products = latestProducts;

    if (!customerName) {
      elements.customerError.textContent = "Enter the customer's name.";
      elements.customerName.setAttribute("aria-invalid", "true");
      isValid = false;
    } else if (customerName.length > 80) {
      elements.customerError.textContent = "Customer name must be 80 characters or fewer.";
      elements.customerName.setAttribute("aria-invalid", "true");
      isValid = false;
    }

    if (lines.length === 0) {
      elements.itemsError.textContent = "Add at least one product to the order.";
      isValid = false;
    }

    lines.forEach((line) => {
      const select = line.querySelector("[data-order-product]");
      const product = latestProducts.find((item) => item.id === select.value);
      const parsedQuantity = parseLineQuantity(line);

      if (!product) {
        setLineError(line, "product", "Choose a product from the catalog.");
        isValid = false;
        return;
      }

      if (selectedIds.has(product.id)) {
        setLineError(line, "product", "This product is already in the order.");
        isValid = false;
        return;
      }

      selectedIds.add(product.id);

      if (!parsedQuantity.isValid) {
        setLineError(line, "quantity", "Enter a whole number greater than zero.");
        isValid = false;
        return;
      }

      if (parsedQuantity.quantity > product.stock) {
        setLineError(
          line,
          "quantity",
          `Only ${NUMBER_FORMATTER.format(product.stock)} ${product.stock === 1 ? "unit" : "units"} available.`,
        );
        isValid = false;
        return;
      }

      orderItems.push({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        quantity: parsedQuantity.quantity,
        unitPrice: product.price,
        lineTotal: roundCurrency(product.price * parsedQuantity.quantity),
      });
    });

    if (!isValid || orderItems.length === 0) {
      const firstInvalid = elements.createDialog.querySelector("[aria-invalid='true']");

      if (firstInvalid) {
        firstInvalid.focus();
      }

      showToast("Check the highlighted order details and try again.", "error");
      return;
    }

    const orderUnitCount = orderItems.reduce((total, item) => total + item.quantity, 0);
    const subtotal = roundCurrency(orderItems.reduce((total, item) => total + item.lineTotal, 0));
    const timestamp = new Date().toISOString();
    const order = {
      id: createOrderCode(new Set(latestOrders.map((item) => item.id))),
      customerName,
      items: orderItems,
      subtotal,
      total: subtotal,
      status: "pending",
      createdAt: timestamp,
      updatedAt: timestamp,
      cancelledAt: "",
      stockRestored: false,
    };

    const nextProducts = latestProducts.map((product) => {
      const item = orderItems.find((orderItem) => orderItem.productId === product.id);
      return item ? { ...product, stock: product.stock - item.quantity } : product;
    });

    const previousHistory = storage.getStockHistory();
    const historyEntries = orderItems.map((item) => {
      const product = latestProducts.find((catalogProduct) => catalogProduct.id === item.productId);

      return {
        id: createEntityId("adj"),
        productId: item.productId,
        productName: item.name,
        type: "decrease",
        quantity: item.quantity,
        previousStock: product.stock,
        newStock: product.stock - item.quantity,
        timestamp,
      };
    });
    const nextHistory = [...historyEntries, ...previousHistory];
    const nextOrders = [order, ...latestOrders];

    if (
      !saveStockOrderTransaction(
        nextProducts,
        nextHistory,
        nextOrders,
        latestProducts,
        previousHistory,
      )
    ) {
      orders = loadOrders();
      products = loadProducts();
      renderOrders();
      showToast("Could not create the order. No stock changes were saved.", "error");
      return;
    }

    orders = nextOrders;
    products = nextProducts;
    recordActivity(
      "order-created",
      `Order #${order.id} was created for ${order.customerName} with ${orderUnitCount} ${
        orderUnitCount === 1 ? "item" : "items"
      } totaling ${CURRENCY_FORMATTER.format(order.total)}.`,
      {
        entityId: order.id,
        entityName: order.customerName,
        timestamp,
        dedupeKey: `order-created:${order.id}`,
      },
    );
    closeCreateOrderDialog();
    renderOrders();
    showToast(`Order #${order.id} created and product stock updated.`);
  }

  /* ------------------------------------------------------------------------
     Persistence
     ------------------------------------------------------------------------ */
  function saveStockOrderTransaction(
    nextProducts,
    nextHistory,
    nextOrders,
    previousProducts,
    previousHistory,
  ) {
    if (!storage.saveProducts(nextProducts)) {
      return false;
    }

    if (!storage.saveStockHistory(nextHistory)) {
      storage.saveProducts(previousProducts);
      return false;
    }

    if (!storage.saveOrders(nextOrders)) {
      storage.saveProducts(previousProducts);
      storage.saveStockHistory(previousHistory);
      return false;
    }

    return true;
  }

  /* ------------------------------------------------------------------------
     Status updates
     ------------------------------------------------------------------------ */
  function handleStatusChange(event) {
    const select = event.target.closest("[data-action='status']");

    if (!select) {
      return;
    }

    const latestOrders = loadOrders();
    const order = latestOrders.find((item) => item.id === select.dataset.orderId);

    if (!order) {
      orders = latestOrders;
      renderOrders();
      closeOrderDetails();
      showToast("This order no longer exists. Orders have been refreshed.", "error");
      return;
    }

    const previousStatus = order.status;
    const nextStatus = select.value;

    if (nextStatus === previousStatus) {
      return;
    }

    if (previousStatus === "cancelled") {
      select.value = previousStatus;
      showToast("Cancelled orders cannot change status.", "error");
      return;
    }

    if (!ORDER_STATUS_META[nextStatus] || nextStatus === "cancelled") {
      select.value = previousStatus;
      showToast("Use the Cancel order action to cancel an order and restore stock.", "error");
      return;
    }

    if (previousStatus === "completed" && nextStatus !== "completed") {
      select.value = previousStatus;
      showToast(
        nextStatus === "pending"
          ? "Completed orders cannot be changed back to Pending."
          : "Completed orders are locked and cannot move back to another status.",
        "error",
      );
      return;
    }

    const timestamp = new Date().toISOString();
    const nextOrders = latestOrders.map((item) =>
      item.id === order.id ? { ...item, status: nextStatus, updatedAt: timestamp } : item,
    );

    if (!storage.saveOrders(nextOrders)) {
      select.value = previousStatus;
      showToast("Could not update the order status. LocalStorage may be unavailable.", "error");
      return;
    }

    orders = nextOrders;
    recordActivity(
      "order-status-changed",
      `Order #${order.id} for ${order.customerName} changed status from ${getStatusMeta(previousStatus).label} to ${getStatusMeta(nextStatus).label}.`,
      {
        entityId: order.id,
        entityName: order.customerName,
        timestamp,
        dedupeKey: `order-status-changed:${order.id}:${timestamp}:${nextStatus}`,
      },
    );
    renderOrders();

    if (elements.detailsDialog.open) {
      renderOrderDetails();
    }

    showToast(`Order #${order.id} marked ${getStatusMeta(nextStatus).label.toLowerCase()}.`);
  }

  /* ------------------------------------------------------------------------
     Cancellation
     ------------------------------------------------------------------------ */
  function openCancelOrderDialog(orderId) {
    const order = orders.find((item) => item.id === orderId);

    if (!order) {
      showToast("This order no longer exists. Orders have been refreshed.", "error");
      orders = loadOrders();
      renderOrders();
      return;
    }

    if (order.status === "cancelled" || order.stockRestored) {
      showToast("This order is already cancelled. Stock will not be restored again.", "error");
      return;
    }

    pendingCancelOrderId = order.id;
    elements.cancelOrderId.textContent = `#${order.id}`;

    if (!elements.cancelDialog.open) {
      elements.cancelDialog.showModal();
    }

    syncBodyModalState();
    window.requestAnimationFrame(() => elements.cancelKeepButton.focus());
  }

  function closeCancelOrderDialog() {
    if (elements.cancelDialog.open) {
      elements.cancelDialog.close();
    }
  }

  function confirmCancelOrder() {
    if (!pendingCancelOrderId) {
      closeCancelOrderDialog();
      return;
    }

    const latestOrders = loadOrders();
    const order = latestOrders.find((item) => item.id === pendingCancelOrderId);

    if (!order) {
      closeCancelOrderDialog();
      orders = latestOrders;
      renderOrders();
      closeOrderDetails();
      showToast("This order no longer exists. Orders have been refreshed.", "error");
      return;
    }

    if (order.status === "cancelled" || order.stockRestored) {
      closeCancelOrderDialog();
      orders = latestOrders;
      renderOrders();

      if (elements.detailsDialog.open) {
        renderOrderDetails();
      }

      showToast("This order is already cancelled. Stock was not restored again.", "error");
      return;
    }

    const latestProducts = loadProducts();
    const restoreQuantities = new Map();

    order.items.forEach((item) => {
      const productExists = latestProducts.some((product) => product.id === item.productId);

      if (!productExists) {
        return;
      }

      restoreQuantities.set(item.productId, (restoreQuantities.get(item.productId) || 0) + item.quantity);
    });

    const timestamp = new Date().toISOString();
    const historyEntries = [];
    const nextProducts = latestProducts.map((product) => {
      const quantity = restoreQuantities.get(product.id);

      if (!quantity) {
        return product;
      }

      const previousStock = product.stock;
      const newStock = previousStock + quantity;

      historyEntries.push({
        id: createEntityId("adj"),
        productId: product.id,
        productName: product.name,
        type: "increase",
        quantity,
        previousStock,
        newStock,
        timestamp,
      });

      return { ...product, stock: newStock };
    });

    const previousHistory = storage.getStockHistory();
    const nextHistory = [...historyEntries, ...previousHistory];
    const nextOrders = latestOrders.map((item) =>
      item.id === order.id
        ? {
            ...item,
            status: "cancelled",
            stockRestored: true,
            cancelledAt: timestamp,
            updatedAt: timestamp,
          }
        : item,
    );

    if (
      !saveStockOrderTransaction(
        nextProducts,
        nextHistory,
        nextOrders,
        latestProducts,
        previousHistory,
      )
    ) {
      closeCancelOrderDialog();
      orders = loadOrders();
      products = loadProducts();
      renderOrders();

      if (elements.detailsDialog.open) {
        renderOrderDetails();
      }

      showToast("Could not cancel the order. Stock was not changed.", "error");
      return;
    }

    orders = nextOrders;
    products = nextProducts;
    closeCancelOrderDialog();
    renderOrders();

    if (elements.detailsDialog.open) {
      renderOrderDetails();
    }

    const restoredCount = restoreQuantities.size;
    const missingCount = order.items.filter(
      (item) => !latestProducts.some((product) => product.id === item.productId),
    ).length;
    let message = `Order #${order.id} cancelled.`;
    let activityDescription = `Order #${order.id} for ${order.customerName} was cancelled.`;

    if (restoredCount > 0) {
      const restoredSummary = `Stock restored for ${restoredCount} ${restoredCount === 1 ? "product" : "products"}.`;
      message += ` ${restoredSummary}`;
      activityDescription += ` ${restoredSummary}`;
    } else {
      const noRestoreSummary = "No linked products were available to restore.";
      message += ` ${noRestoreSummary}`;
      activityDescription += ` ${noRestoreSummary}`;
    }

    if (missingCount > 0) {
      const missingSummary = `${missingCount} ${missingCount === 1 ? "item is" : "items are"} no longer in the catalog.`;
      message += ` ${missingSummary}`;
      activityDescription += ` ${missingSummary}`;
    }

    recordActivity("order-cancelled", activityDescription, {
      entityId: order.id,
      entityName: order.customerName,
      timestamp,
      dedupeKey: `order-cancelled:${order.id}`,
    });
    showToast(message);
  }

  /* ------------------------------------------------------------------------
     Orders interactions
     ------------------------------------------------------------------------ */
  document.querySelectorAll("[data-open-order-dialog]").forEach((button) => {
    button.addEventListener("click", openCreateOrderDialog);
  });

  document.querySelectorAll("[data-close-order-dialog]").forEach((button) => {
    button.addEventListener("click", closeCreateOrderDialog);
  });

  document.querySelectorAll("[data-close-order-details]").forEach((button) => {
    button.addEventListener("click", closeOrderDetails);
  });

  elements.createForm.addEventListener("submit", handleCreateOrderSubmit);
  elements.customerName.addEventListener("input", () => {
    elements.customerError.textContent = "";
    elements.customerName.removeAttribute("aria-invalid");
  });

  elements.addLine.addEventListener("click", () => {
    const line = addOrderLine();

    if (!line) {
      showToast("Every available product is already in this order.", "error");
      return;
    }

    const select = line.querySelector("[data-order-product]");
    select.focus();
  });

  elements.orderLines.addEventListener("change", (event) => {
    if (event.target.matches("[data-order-product]")) {
      const line = event.target.closest("[data-order-line]");
      setLineError(line, "product", "");
      elements.itemsError.textContent = "";
      refreshProductOptions();
      getOrderLines().forEach(syncLineProduct);
      updateFormTotals();
      updateFormControls();
    }
  });

  elements.orderLines.addEventListener("input", (event) => {
    if (event.target.matches("[data-order-quantity]")) {
      const line = event.target.closest("[data-order-line]");
      setLineError(line, "quantity", "");
      elements.itemsError.textContent = "";
      updateFormTotals();
    }
  });

  elements.orderLines.addEventListener("click", (event) => {
    const removeButton = event.target.closest("[data-remove-order-line]");

    if (!removeButton) {
      return;
    }

    const line = removeButton.closest("[data-order-line]");

    if (line) {
      removeOrderLine(line);
    }
  });

  elements.search.addEventListener("input", renderOrders);
  elements.statusFilter.addEventListener("change", renderOrders);
  elements.clearFilters.addEventListener("click", () => {
    elements.search.value = "";
    elements.statusFilter.value = "";
    renderOrders();

    if (!elements.toolbar.hidden) {
      elements.search.focus();
    }
  });
  elements.emptyClear.addEventListener("click", () => {
    elements.search.value = "";
    elements.statusFilter.value = "";
    renderOrders();

    if (!elements.toolbar.hidden) {
      elements.search.focus();
    }
  });

  elements.tableBody.addEventListener("click", (event) => {
    const actionButton = event.target.closest("button[data-action]");

    if (!actionButton) {
      return;
    }

    const order = orders.find((item) => item.id === actionButton.dataset.orderId);

    if (!order) {
      showToast("This order no longer exists. Orders have been refreshed.", "error");
      orders = loadOrders();
      renderOrders();
      return;
    }

    if (actionButton.dataset.action === "view") {
      openOrderDetails(order.id);
    } else if (actionButton.dataset.action === "cancel") {
      openCancelOrderDialog(order.id);
    }
  });

  elements.tableBody.addEventListener("change", handleStatusChange);
  elements.detailsStatus.addEventListener("change", handleStatusChange);

  elements.detailsCancelButton.addEventListener("click", () => {
    const order = getCurrentDetailsOrder();

    if (order) {
      openCancelOrderDialog(order.id);
    }
  });

  elements.cancelKeepButton.addEventListener("click", closeCancelOrderDialog);
  elements.cancelConfirmButton.addEventListener("click", confirmCancelOrder);

  [elements.createDialog, elements.detailsDialog, elements.cancelDialog].forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) {
        return;
      }

      if (dialog === elements.createDialog) {
        closeCreateOrderDialog();
      } else if (dialog === elements.detailsDialog) {
        closeOrderDetails();
      } else {
        closeCancelOrderDialog();
      }
    });
  });

  elements.createDialog.addEventListener("close", syncBodyModalState);
  elements.detailsDialog.addEventListener("close", () => {
    currentDetailsOrderId = null;
    syncBodyModalState();
  });
  elements.cancelDialog.addEventListener("close", () => {
    pendingCancelOrderId = null;
    syncBodyModalState();
  });

  window.addEventListener("storage", (event) => {
    if (event.key === storage.ORDERS_KEY) {
      orders = loadOrders();
      renderOrders();

      if (elements.detailsDialog.open) {
        if (getCurrentDetailsOrder()) {
          renderOrderDetails();
        } else {
          closeOrderDetails();
        }
      }

      showToast("Orders refreshed from another tab.");
      return;
    }

    if (event.key === storage.PRODUCTS_KEY) {
      products = loadProducts();

      if (elements.createDialog.open) {
        refreshProductOptions();
        getOrderLines().forEach(syncLineProduct);
        updateFormTotals();
        updateFormControls();
      }
    }
  });

  /* ------------------------------------------------------------------------
     Initialization
     ------------------------------------------------------------------------ */
  window.addEventListener("stockflow:route-changed", (event) => {
    if (!event.detail || event.detail.route !== "orders" || hasInitialized) {
      return;
    }

    // Keep the skeleton visible for the first painted frame of this route.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        orders = loadOrders();
        products = loadProducts();
        renderOrders();
      });
    });
  });

  if (!storage.isAvailable()) {
    elements.storageStatus.classList.add("catalog-footer__storage--warning");
    elements.storageStatus.querySelector(".live-dot").classList.add("live-dot--muted");
    elements.storageStatusText.textContent = "LocalStorage unavailable — orders cannot be saved";
  }
})();

/* ==========================================================================
   StockFlow - Inventory module
   Displays live stock, adjusts quantities, stores thresholds, and records an
   adjustment history. Product records remain owned by the Products module.
   ========================================================================== */

(() => {
  "use strict";

  const storage = window.StockFlowStorage;
  const inventoryPage = document.getElementById("inventory");

  if (!storage || !inventoryPage) {
    return;
  }

  const elements = {
    metrics: {
      totalProducts: document.getElementById("inventoryMetricTotalProducts"),
      totalUnits: document.getElementById("inventoryMetricTotalUnits"),
      lowStock: document.getElementById("inventoryMetricLowStock"),
      outOfStock: document.getElementById("inventoryMetricOutOfStock"),
    },
    toolbar: document.getElementById("inventoryToolbar"),
    tableWrap: document.getElementById("inventoryTableWrap"),
    tableSkeleton: document.getElementById("inventoryTableSkeleton"),
    tableBody: document.getElementById("inventoryTableBody"),
    search: document.getElementById("inventorySearch"),
    statusFilter: document.getElementById("inventoryStatusFilter"),
    sort: document.getElementById("inventorySort"),
    clearFilters: document.getElementById("inventoryClearFilters"),
    empty: document.getElementById("inventoryEmpty"),
    emptyTitle: document.getElementById("inventoryEmptyTitle"),
    emptyText: document.getElementById("inventoryEmptyText"),
    emptyManage: document.getElementById("inventoryEmptyManage"),
    emptyClear: document.getElementById("inventoryEmptyClear"),
    countLabel: document.getElementById("inventoryCountLabel"),
    storageStatus: document.getElementById("inventoryStorageStatus"),
    storageStatusText: document.getElementById("inventoryStorageStatusText"),
    historyTableWrap: document.getElementById("stockHistoryTableWrap"),
    historyTableBody: document.getElementById("stockHistoryTableBody"),
    historyEmpty: document.getElementById("stockHistoryEmpty"),
    historyCount: document.getElementById("stockHistoryCount"),
    toastRegion: document.getElementById("toastRegion"),
  };

  const requiredElements = [
    elements.metrics.totalProducts,
    elements.metrics.totalUnits,
    elements.metrics.lowStock,
    elements.metrics.outOfStock,
    elements.toolbar,
    elements.tableWrap,
    elements.tableSkeleton,
    elements.tableBody,
    elements.search,
    elements.statusFilter,
    elements.sort,
    elements.clearFilters,
    elements.empty,
    elements.emptyTitle,
    elements.emptyText,
    elements.emptyManage,
    elements.emptyClear,
    elements.countLabel,
    elements.storageStatus,
    elements.storageStatusText,
    elements.historyTableWrap,
    elements.historyTableBody,
    elements.historyEmpty,
    elements.historyCount,
    elements.toastRegion,
  ];

  if (requiredElements.some((element) => !element)) {
    return;
  }

  const NUMBER_FORMATTER = new Intl.NumberFormat("en-US");
  const HISTORY_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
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

  let products = loadProducts();
  let stockHistory = loadHistory();
  let hasInitialized = false;

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
  }

  function createEntityId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return `${prefix}_${window.crypto.randomUUID()}`;
    }

    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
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
      price: Math.max(0, price),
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

  function normalizeHistoryEntry(rawEntry) {
    if (!rawEntry || typeof rawEntry !== "object") {
      return null;
    }

    const productName = typeof rawEntry.productName === "string" ? rawEntry.productName.trim() : "";
    const productId = typeof rawEntry.productId === "string" ? rawEntry.productId.trim() : "";
    const type = rawEntry.type === "increase" || rawEntry.type === "decrease" ? rawEntry.type : "";
    const quantity = Number(rawEntry.quantity);
    const previousStock = Number(rawEntry.previousStock);
    const newStock = Number(rawEntry.newStock);
    const parsedTimestamp = new Date(rawEntry.timestamp);

    if (
      !productName ||
      !type ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      !Number.isInteger(previousStock) ||
      previousStock < 0 ||
      !Number.isInteger(newStock) ||
      newStock < 0 ||
      Number.isNaN(parsedTimestamp.getTime())
    ) {
      return null;
    }

    return {
      id: typeof rawEntry.id === "string" && rawEntry.id ? rawEntry.id : createEntityId("adj"),
      productId,
      productName,
      type,
      quantity,
      previousStock,
      newStock,
      timestamp: parsedTimestamp.toISOString(),
    };
  }

  function loadHistory() {
    return storage
      .getStockHistory()
      .map(normalizeHistoryEntry)
      .filter(Boolean)
      .sort((first, second) => new Date(second.timestamp) - new Date(first.timestamp));
  }

  function getStockState(product) {
    if (product.stock === 0) {
      return { key: "out", label: "Out of stock" };
    }

    if (product.stock <= product.threshold) {
      return { key: "low", label: "Low stock" };
    }

    return { key: "in", label: "In stock" };
  }

  function getVisibleProducts() {
    const searchTerm = elements.search.value.trim().toLowerCase();
    const selectedStatus = elements.statusFilter.value;
    const sortMode = elements.sort.value;

    const visibleProducts = products.filter((product) => {
      const matchesSearch =
        !searchTerm ||
        product.name.toLowerCase().includes(searchTerm) ||
        product.sku.toLowerCase().includes(searchTerm);
      const matchesStatus = !selectedStatus || getStockState(product).key === selectedStatus;

      return matchesSearch && matchesStatus;
    });

    const compareByName = (first, second) =>
      first.name.localeCompare(second.name, undefined, { sensitivity: "base" });

    switch (sortMode) {
      case "stock-asc":
        return visibleProducts.sort((first, second) => first.stock - second.stock || compareByName(first, second));
      case "stock-desc":
        return visibleProducts.sort((first, second) => second.stock - first.stock || compareByName(first, second));
      case "name-asc":
      default:
        return visibleProducts.sort(compareByName);
    }
  }

  function hasActiveFilters() {
    return Boolean(elements.search.value.trim() || elements.statusFilter.value);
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

  function getAvatarClass(product) {
    const source = product.sku || product.name;
    let hash = 0;

    for (let index = 0; index < source.length; index += 1) {
      hash = (hash * 31 + source.charCodeAt(index)) >>> 0;
    }

    return AVATAR_CLASSES[hash % AVATAR_CLASSES.length];
  }

  function formatHistoryTimestamp(timestamp) {
    const parsedDate = new Date(timestamp);

    if (Number.isNaN(parsedDate.getTime())) {
      return { label: "Unknown time", iso: "" };
    }

    return {
      label: HISTORY_DATE_FORMATTER.format(parsedDate),
      iso: parsedDate.toISOString(),
    };
  }

  function findThresholdInput(productId) {
    return Array.from(elements.tableBody.querySelectorAll("[data-threshold-input]")).find(
      (input) => input.dataset.productId === productId,
    );
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */
  function updateMetrics() {
    const states = products.map(getStockState);
    const totalUnits = products.reduce((total, product) => total + product.stock, 0);
    const lowStockCount = states.filter((state) => state.key === "low").length;
    const outOfStockCount = states.filter((state) => state.key === "out").length;

    elements.metrics.totalProducts.textContent = NUMBER_FORMATTER.format(products.length);
    elements.metrics.totalUnits.textContent = NUMBER_FORMATTER.format(totalUnits);
    elements.metrics.lowStock.textContent = NUMBER_FORMATTER.format(lowStockCount);
    elements.metrics.outOfStock.textContent = NUMBER_FORMATTER.format(outOfStockCount);
  }

  function productRowTemplate(product) {
    const stockState = getStockState(product);
    const productId = escapeHtml(product.id);
    const productName = escapeHtml(product.name);
    const productSku = escapeHtml(product.sku);
    const initials = escapeHtml(getInitials(product.name));
    const avatarClass = getAvatarClass(product);
    const stockQuantity = NUMBER_FORMATTER.format(product.stock);
    const unitLabel = product.stock === 1 ? "unit" : "units";
    const decreaseDisabled = product.stock === 0 ? " disabled" : "";

    return `
      <tr data-product-id="${productId}">
        <td data-label="Product">
          <div class="product-cell">
            <span class="product-avatar ${avatarClass}" aria-hidden="true">${initials}</span>
            <span class="product-cell__text">
              <span class="product-cell__name">${productName}</span>
              <span class="product-cell__sku">${productSku}</span>
            </span>
          </div>
        </td>
        <td data-label="Status">
          <span class="stock-badge stock-badge--${stockState.key}">${stockState.label}</span>
        </td>
        <td data-label="Current stock">
          <span class="inventory-stock">
            <strong class="inventory-stock__value">${stockQuantity}</strong>
            <span class="inventory-stock__unit">${unitLabel}</span>
          </span>
        </td>
        <td data-label="Adjust by 1">
          <div class="stock-stepper">
            <button class="stock-step stock-step--down" type="button" data-action="decrease" data-product-id="${productId}" aria-label="Decrease ${productName} stock by 1" title="Decrease by 1"${decreaseDisabled}>
              <svg class="icon" aria-hidden="true"><use href="#icon-minus"></use></svg>
            </button>
            <button class="stock-step stock-step--up" type="button" data-action="increase" data-product-id="${productId}" aria-label="Increase ${productName} stock by 1" title="Increase by 1">
              <svg class="icon" aria-hidden="true"><use href="#icon-plus"></use></svg>
            </button>
          </div>
        </td>
        <td data-label="Low-stock threshold">
          <div class="threshold-control">
            <input class="threshold-input" type="number" min="0" step="1" inputmode="numeric" value="${product.threshold}" data-threshold-input data-product-id="${productId}" aria-label="Low-stock threshold for ${productName}" />
            <button class="threshold-save" type="button" data-action="save-threshold" data-product-id="${productId}">Save</button>
          </div>
        </td>
      </tr>
    `;
  }

  function historyRowTemplate(entry) {
    const timestamp = formatHistoryTimestamp(entry.timestamp);
    const typeLabel = entry.type === "increase" ? "Increase" : "Decrease";
    const quantityLabel = `${entry.type === "increase" ? "+" : "-"}${NUMBER_FORMATTER.format(entry.quantity)}`;
    const previousStock = NUMBER_FORMATTER.format(entry.previousStock);
    const newStock = NUMBER_FORMATTER.format(entry.newStock);

    return `
      <tr data-history-id="${escapeHtml(entry.id)}">
        <td data-label="When"><time class="history-time" datetime="${escapeHtml(timestamp.iso)}">${escapeHtml(timestamp.label)}</time></td>
        <td data-label="Product"><span class="history-product">${escapeHtml(entry.productName)}</span></td>
        <td data-label="Type">
          <span class="history-type history-type--${entry.type}">${typeLabel}</span>
        </td>
        <td data-label="Quantity" class="history-quantity history-quantity--${entry.type}">${quantityLabel}</td>
        <td data-label="Previous" class="history-stock">${previousStock}</td>
        <td data-label="New" class="history-stock history-stock--new">${newStock}</td>
      </tr>
    `;
  }

  function renderInventory() {
    elements.tableSkeleton.hidden = true;
    hasInitialized = true;
    updateMetrics();

    const visibleProducts = getVisibleProducts();
    const hasProducts = products.length > 0;

    if (!hasProducts) {
      elements.search.value = "";
      elements.statusFilter.value = "";
    }

    const filtersActive = hasActiveFilters();

    elements.toolbar.hidden = !hasProducts;
    elements.clearFilters.hidden = !filtersActive;

    if (!hasProducts) {
      elements.tableBody.replaceChildren();
      elements.tableWrap.hidden = true;
      elements.empty.hidden = false;
      elements.emptyTitle.textContent = "No products to manage";
      elements.emptyText.textContent =
        "Add products to your catalog first, then come back here to track and adjust their stock.";
      elements.emptyManage.hidden = false;
      elements.emptyClear.hidden = true;
      elements.countLabel.textContent = "0 products";
      return;
    }

    if (visibleProducts.length === 0) {
      elements.tableBody.replaceChildren();
      elements.tableWrap.hidden = true;
      elements.empty.hidden = false;
      elements.emptyTitle.textContent = "No matching products";
      elements.emptyText.textContent =
        "Try a different search term or stock status, or clear your filters to see the full inventory.";
      elements.emptyManage.hidden = true;
      elements.emptyClear.hidden = false;
      elements.countLabel.textContent = `0 of ${NUMBER_FORMATTER.format(products.length)} products`;
      return;
    }

    elements.empty.hidden = true;
    elements.tableWrap.hidden = false;
    elements.tableBody.innerHTML = visibleProducts.map(productRowTemplate).join("");

    elements.countLabel.textContent =
      visibleProducts.length === products.length
        ? `${NUMBER_FORMATTER.format(products.length)} ${products.length === 1 ? "product" : "products"}`
        : `${NUMBER_FORMATTER.format(visibleProducts.length)} of ${NUMBER_FORMATTER.format(
            products.length,
          )} products`;
  }

  function renderHistory() {
    if (stockHistory.length === 0) {
      elements.historyTableBody.replaceChildren();
      elements.historyTableWrap.hidden = true;
      elements.historyEmpty.hidden = false;
      elements.historyCount.textContent = "0 entries";
      return;
    }

    elements.historyEmpty.hidden = true;
    elements.historyTableWrap.hidden = false;
    elements.historyTableBody.innerHTML = stockHistory.map(historyRowTemplate).join("");
    elements.historyCount.textContent = `${NUMBER_FORMATTER.format(stockHistory.length)} ${
      stockHistory.length === 1 ? "entry" : "entries"
    }`;
  }

  function clearFilters() {
    elements.search.value = "";
    elements.statusFilter.value = "";
    renderInventory();

    if (!elements.toolbar.hidden) {
      elements.search.focus();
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

  /* ------------------------------------------------------------------------
     Stock adjustments
     ------------------------------------------------------------------------ */
  function saveStockChange(nextProducts, nextHistory, previousProducts) {
    if (!storage.saveProducts(nextProducts)) {
      showToast("Could not update stock. LocalStorage may be unavailable.", "error");
      return false;
    }

    if (!storage.saveStockHistory(nextHistory)) {
      storage.saveProducts(previousProducts);
      showToast("Could not save adjustment history. Stock was not changed.", "error");
      return false;
    }

    return true;
  }

  function adjustStock(product, direction) {
    const delta = direction === "increase" ? 1 : -1;
    const previousStock = product.stock;
    const newStock = previousStock + delta;

    if (newStock < 0) {
      showToast("Stock cannot go below zero.", "error");
      return;
    }

    const previousProducts = products;
    const nextProducts = products.map((item) => (item.id === product.id ? { ...item, stock: newStock } : item));
    const historyEntry = {
      id: createEntityId("adj"),
      productId: product.id,
      productName: product.name,
      type: direction,
      quantity: Math.abs(delta),
      previousStock,
      newStock,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [historyEntry, ...stockHistory];

    if (!saveStockChange(nextProducts, nextHistory, previousProducts)) {
      products = loadProducts();
      stockHistory = loadHistory();
      renderInventory();
      renderHistory();
      return;
    }

    products = nextProducts;
    stockHistory = nextHistory;
    renderInventory();
    renderHistory();
    recordActivity(
      direction === "increase" ? "stock-increased" : "stock-decreased",
      `Stock for "${product.name}" ${direction === "increase" ? "increased" : "decreased"} from ${previousStock} to ${newStock}.`,
      {
        entityId: product.id,
        entityName: product.name,
        timestamp: historyEntry.timestamp,
        dedupeKey: `stock-${direction}:${historyEntry.id}`,
      },
    );
    showToast(
      `"${product.name}" stock ${direction === "increase" ? "increased" : "decreased"} from ${previousStock} to ${newStock}.`,
    );

    const actionButton = Array.from(
      elements.tableBody.querySelectorAll(`[data-action="${direction}"][data-product-id]`),
    ).find((button) => button.dataset.productId === product.id);

    if (actionButton && !actionButton.disabled) {
      actionButton.focus({ preventScroll: true });
    }
  }

  function updateThreshold(product, input) {
    const rawValue = input.value.trim();
    const threshold = Number(rawValue);

    if (!rawValue || !Number.isInteger(threshold) || threshold < 0) {
      input.setAttribute("aria-invalid", "true");
      input.focus();
      showToast("Low-stock threshold must be a whole number of zero or greater.", "error");
      return;
    }

    input.removeAttribute("aria-invalid");

    if (threshold === product.threshold) {
      showToast(`"${product.name}" already has a low-stock threshold of ${threshold}.`);
      return;
    }

    const nextProducts = products.map((item) =>
      item.id === product.id ? { ...item, threshold } : item,
    );

    if (!storage.saveProducts(nextProducts)) {
      showToast("Could not update the threshold. LocalStorage may be unavailable.", "error");
      return;
    }

    products = nextProducts;
    renderInventory();
    showToast(`Low-stock threshold for "${product.name}" updated to ${threshold}.`);

    const refreshedInput = findThresholdInput(product.id);
    if (refreshedInput) {
      refreshedInput.focus({ preventScroll: true });
    }
  }

  /* ------------------------------------------------------------------------
     Inventory interactions
     ------------------------------------------------------------------------ */
  elements.tableBody.addEventListener("click", (event) => {
    const actionButton = event.target.closest("button[data-action]");

    if (!actionButton) {
      return;
    }

    const product = products.find((item) => item.id === actionButton.dataset.productId);

    if (!product) {
      showToast("This product no longer exists. Inventory has been refreshed.", "error");
      products = loadProducts();
      renderInventory();
      return;
    }

    if (actionButton.dataset.action === "increase" || actionButton.dataset.action === "decrease") {
      adjustStock(product, actionButton.dataset.action);
      return;
    }

    if (actionButton.dataset.action === "save-threshold") {
      const thresholdControl = actionButton.closest(".threshold-control");
      const thresholdInput = thresholdControl ? thresholdControl.querySelector("[data-threshold-input]") : null;

      if (thresholdInput) {
        updateThreshold(product, thresholdInput);
      }
    }
  });

  elements.tableBody.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !event.target.matches("[data-threshold-input]")) {
      return;
    }

    event.preventDefault();

    const product = products.find((item) => item.id === event.target.dataset.productId);

    if (product) {
      updateThreshold(product, event.target);
    }
  });

  elements.tableBody.addEventListener("input", (event) => {
    if (event.target.matches("[data-threshold-input]")) {
      event.target.removeAttribute("aria-invalid");
    }
  });

  elements.search.addEventListener("input", renderInventory);
  elements.statusFilter.addEventListener("change", renderInventory);
  elements.sort.addEventListener("change", renderInventory);
  elements.clearFilters.addEventListener("click", clearFilters);
  elements.emptyClear.addEventListener("click", clearFilters);

  window.addEventListener(storage.PRODUCTS_CHANGED_EVENT, () => {
    products = loadProducts();
    renderInventory();
  });

  window.addEventListener(storage.STOCK_HISTORY_CHANGED_EVENT, () => {
    stockHistory = loadHistory();
    renderHistory();
  });

  window.addEventListener("storage", (event) => {
    if (event.key === storage.PRODUCTS_KEY) {
      products = loadProducts();
      renderInventory();
      showToast("Inventory refreshed from another tab.");
    } else if (event.key === storage.STOCK_HISTORY_KEY) {
      stockHistory = loadHistory();
      renderHistory();
      showToast("Adjustment history refreshed from another tab.");
    }
  });

  /* ------------------------------------------------------------------------
     Initialization
     ------------------------------------------------------------------------ */
  window.addEventListener("stockflow:route-changed", (event) => {
    if (!event.detail || event.detail.route !== "inventory") {
      return;
    }

    if (hasInitialized) {
      renderInventory();
      renderHistory();
      return;
    }

    // Keep the skeleton visible for the first painted frame of this route.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        renderInventory();
        renderHistory();
      });
    });
  });

  if (!storage.isAvailable()) {
    elements.storageStatus.classList.add("catalog-footer__storage--warning");
    elements.storageStatus.querySelector(".live-dot").classList.add("live-dot--muted");
    elements.storageStatusText.textContent = "LocalStorage unavailable — stock changes cannot be saved";
  }
})();

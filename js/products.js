/* ==========================================================================
   StockFlow - Products module
   Handles the product catalog UI, validation, and LocalStorage persistence.
   ========================================================================== */

(() => {
  "use strict";

  const storage = window.StockFlowStorage;
  const productsPage = document.getElementById("products");

  if (!storage || !productsPage) {
    return;
  }

  const elements = {
    // Catalog
    metrics: {
      total: document.getElementById("metricTotalProducts"),
      categories: document.getElementById("metricCategories"),
      lowStock: document.getElementById("metricLowStock"),
      inventoryValue: document.getElementById("metricInventoryValue"),
    },
    toolbar: document.getElementById("catalogToolbar"),
    tableWrap: document.getElementById("productsTableWrap"),
    tableSkeleton: document.getElementById("productsTableSkeleton"),
    tableBody: document.getElementById("productsTableBody"),
    search: document.getElementById("productSearch"),
    categoryFilter: document.getElementById("categoryFilter"),
    sort: document.getElementById("sortProducts"),
    clearFilters: document.getElementById("clearFiltersButton"),
    empty: document.getElementById("catalogEmpty"),
    emptyTitle: document.getElementById("catalogEmptyTitle"),
    emptyText: document.getElementById("catalogEmptyText"),
    emptyAddButton: document.getElementById("emptyAddButton"),
    emptyClearButton: document.getElementById("emptyClearButton"),
    countLabel: document.getElementById("productCountLabel"),
    storageStatus: document.getElementById("storageStatus"),
    storageStatusText: document.getElementById("storageStatusText"),

    // Product dialog
    productDialog: document.getElementById("productDialog"),
    productForm: document.getElementById("productForm"),
    productId: document.getElementById("productId"),
    productName: document.getElementById("productName"),
    productSku: document.getElementById("productSku"),
    productCategory: document.getElementById("productCategory"),
    productPrice: document.getElementById("productPrice"),
    productStock: document.getElementById("productStock"),
    productThreshold: document.getElementById("productThreshold"),
    productNameError: document.getElementById("productNameError"),
    productSkuError: document.getElementById("productSkuError"),
    productCategoryError: document.getElementById("productCategoryError"),
    productPriceError: document.getElementById("productPriceError"),
    productStockError: document.getElementById("productStockError"),
    productThresholdError: document.getElementById("productThresholdError"),
    productDialogEyebrow: document.getElementById("productDialogEyebrow"),
    productDialogTitle: document.getElementById("productDialogTitle"),
    productDialogDescription: document.getElementById("productDialogDescription"),
    productSubmitButton: document.getElementById("productSubmitButton"),

    // Delete dialog
    deleteDialog: document.getElementById("deleteDialog"),
    deleteProductName: document.getElementById("deleteProductName"),
    deleteCancelButton: document.getElementById("deleteCancelButton"),
    deleteConfirmButton: document.getElementById("deleteConfirmButton"),

    // Feedback
    toastRegion: document.getElementById("toastRegion"),
  };

  const requiredElements = [
    elements.metrics.total,
    elements.metrics.categories,
    elements.metrics.lowStock,
    elements.metrics.inventoryValue,
    elements.toolbar,
    elements.tableWrap,
    elements.tableSkeleton,
    elements.tableBody,
    elements.search,
    elements.categoryFilter,
    elements.sort,
    elements.clearFilters,
    elements.empty,
    elements.emptyTitle,
    elements.emptyText,
    elements.emptyAddButton,
    elements.emptyClearButton,
    elements.countLabel,
    elements.storageStatus,
    elements.storageStatusText,
    elements.productDialog,
    elements.productForm,
    elements.productName,
    elements.productSku,
    elements.productCategory,
    elements.productPrice,
    elements.productStock,
    elements.productThreshold,
    elements.productDialogTitle,
    elements.productDialogEyebrow,
    elements.productDialogDescription,
    elements.productSubmitButton,
    elements.deleteDialog,
    elements.deleteProductName,
    elements.deleteCancelButton,
    elements.deleteConfirmButton,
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

  const INVENTORY_VALUE_FORMATTER = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

  const NUMBER_FORMATTER = new Intl.NumberFormat("en-US");
  const AVATAR_CLASSES = ["avatar--indigo", "avatar--cyan", "avatar--amber", "avatar--green", "avatar--rose"];
  const HTML_ESCAPES = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  const fieldConfig = {
    name: { input: elements.productName, error: elements.productNameError },
    sku: { input: elements.productSku, error: elements.productSkuError },
    category: { input: elements.productCategory, error: elements.productCategoryError },
    price: { input: elements.productPrice, error: elements.productPriceError },
    stock: { input: elements.productStock, error: elements.productStockError },
    threshold: { input: elements.productThreshold, error: elements.productThresholdError },
  };

  let products = loadProducts();
  let editingProductId = null;
  let pendingDeleteId = null;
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

  function createProductId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return `prd_${window.crypto.randomUUID()}`;
    }

    return `prd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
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
      id: storedId || createProductId(),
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
        product.id = createProductId();
      }

      seenIds.add(product.id);
      normalizedProducts.push(product);
    });

    return normalizedProducts;
  }

  function getCategories() {
    return [...new Set(products.map((product) => product.category))].sort((first, second) =>
      first.localeCompare(second, undefined, { sensitivity: "base" }),
    );
  }

  function getVisibleProducts() {
    const searchTerm = elements.search.value.trim().toLowerCase();
    const selectedCategory = elements.categoryFilter.value;
    const sortMode = elements.sort.value;

    const visibleProducts = products.filter((product) => {
      const matchesSearch =
        !searchTerm ||
        product.name.toLowerCase().includes(searchTerm) ||
        product.sku.toLowerCase().includes(searchTerm);
      const matchesCategory = !selectedCategory || product.category === selectedCategory;

      return matchesSearch && matchesCategory;
    });

    const compareByName = (first, second) =>
      first.name.localeCompare(second.name, undefined, { sensitivity: "base" });

    switch (sortMode) {
      case "price-asc":
        return visibleProducts.sort((first, second) => first.price - second.price || compareByName(first, second));
      case "price-desc":
        return visibleProducts.sort((first, second) => second.price - first.price || compareByName(first, second));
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
    return Boolean(elements.search.value.trim() || elements.categoryFilter.value);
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

  function productRowTemplate(product) {
    const stockState = getStockState(product);
    const productId = escapeHtml(product.id);
    const productName = escapeHtml(product.name);
    const productSku = escapeHtml(product.sku);
    const productCategory = escapeHtml(product.category);
    const initials = escapeHtml(getInitials(product.name));
    const avatarClass = getAvatarClass(product);
    const price = CURRENCY_FORMATTER.format(product.price);
    const stockQuantity = NUMBER_FORMATTER.format(product.stock);
    const threshold = `${NUMBER_FORMATTER.format(product.threshold)} ${
      product.threshold === 1 ? "unit" : "units"
    }`;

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
        <td data-label="Category"><span class="category-pill">${productCategory}</span></td>
        <td data-label="Price" class="product-price">${price}</td>
        <td data-label="Stock">
          <span class="stock-cell">
            <strong class="stock-cell__value">${stockQuantity}</strong>
            <span class="stock-badge stock-badge--${stockState.key}">${stockState.label}</span>
          </span>
        </td>
        <td data-label="Low-stock at" class="product-threshold">${threshold}</td>
        <td data-label="Actions" class="product-actions-cell">
          <div class="table-actions">
            <button class="table-action" type="button" data-action="edit" data-product-id="${productId}" aria-label="Edit ${productName}" title="Edit product">
              <svg class="icon" aria-hidden="true"><use href="#icon-edit"></use></svg>
            </button>
            <button class="table-action table-action--danger" type="button" data-action="delete" data-product-id="${productId}" aria-label="Delete ${productName}" title="Delete product">
              <svg class="icon" aria-hidden="true"><use href="#icon-trash"></use></svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */
  function updateMetrics() {
    const categories = getCategories();
    const lowStockCount = products.filter((product) => product.stock <= product.threshold).length;
    const inventoryValue = products.reduce((total, product) => total + product.price * product.stock, 0);

    elements.metrics.total.textContent = NUMBER_FORMATTER.format(products.length);
    elements.metrics.categories.textContent = NUMBER_FORMATTER.format(categories.length);
    elements.metrics.lowStock.textContent = NUMBER_FORMATTER.format(lowStockCount);
    elements.metrics.inventoryValue.textContent = INVENTORY_VALUE_FORMATTER.format(inventoryValue);
  }

  function syncCategoryOptions() {
    const selectedCategory = elements.categoryFilter.value;
    const categories = getCategories();

    elements.categoryFilter.replaceChildren(new Option("All categories", ""));
    categories.forEach((category) => {
      elements.categoryFilter.append(new Option(category, category));
    });

    elements.categoryFilter.value = categories.includes(selectedCategory) ? selectedCategory : "";
  }

  function renderProducts() {
    elements.tableSkeleton.hidden = true;
    hasInitialized = true;
    updateMetrics();
    syncCategoryOptions();

    const visibleProducts = getVisibleProducts();
    const hasProducts = products.length > 0;
    const filtersActive = hasActiveFilters();

    elements.toolbar.hidden = !hasProducts;
    elements.clearFilters.hidden = !filtersActive;
    elements.emptyAddButton.hidden = true;
    elements.emptyClearButton.hidden = true;

    if (!hasProducts) {
      elements.tableBody.replaceChildren();
      elements.tableWrap.hidden = true;
      elements.empty.hidden = false;
      elements.emptyTitle.textContent = "No products yet";
      elements.emptyText.textContent =
        "Add your first product to start building your catalog and tracking stock thresholds.";
      elements.emptyAddButton.hidden = false;
      elements.countLabel.textContent = "0 products";
      return;
    }

    if (visibleProducts.length === 0) {
      elements.tableBody.replaceChildren();
      elements.tableWrap.hidden = true;
      elements.empty.hidden = false;
      elements.emptyTitle.textContent = "No matching products";
      elements.emptyText.textContent =
        "Try a different search term or category, or clear your filters to see the full catalog.";
      elements.emptyClearButton.hidden = false;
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

  function clearFilters() {
    elements.search.value = "";
    elements.categoryFilter.value = "";
    renderProducts();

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

  function syncBodyModalState() {
    document.body.classList.toggle(
      "modal-open",
      elements.productDialog.open || elements.deleteDialog.open,
    );
  }

  /* ------------------------------------------------------------------------
     Product form
     ------------------------------------------------------------------------ */
  function clearFormErrors() {
    Object.values(fieldConfig).forEach(({ input, error }) => {
      error.textContent = "";
      input.removeAttribute("aria-invalid");
    });
  }

  function setFieldError(fieldName, message) {
    const field = fieldConfig[fieldName];

    if (!field) {
      return;
    }

    field.error.textContent = message;
    field.input.setAttribute("aria-invalid", "true");
  }

  function openProductDialog(product = null) {
    editingProductId = product ? product.id : null;
    elements.productForm.reset();
    clearFormErrors();
    elements.productId.value = product ? product.id : "";

    if (product) {
      elements.productName.value = product.name;
      elements.productSku.value = product.sku;
      elements.productCategory.value = product.category;
      elements.productPrice.value = String(product.price);
      elements.productStock.value = String(product.stock);
      elements.productThreshold.value = String(product.threshold);
      elements.productDialogEyebrow.textContent = "Editing product";
      elements.productDialogTitle.textContent = "Edit product";
      elements.productDialogDescription.textContent = "Update product details, pricing, or stock settings.";
      elements.productSubmitButton.textContent = "Save changes";
    } else {
      elements.productDialogEyebrow.textContent = "New product";
      elements.productDialogTitle.textContent = "Add product";
      elements.productDialogDescription.textContent = "Create a product and set its stock threshold.";
      elements.productSubmitButton.textContent = "Add product";
    }

    if (!elements.productDialog.open) {
      elements.productDialog.showModal();
    }

    syncBodyModalState();
    window.requestAnimationFrame(() => elements.productName.focus());
  }

  function closeProductDialog() {
    if (elements.productDialog.open) {
      elements.productDialog.close();
    }
  }

  function validateProductForm() {
    clearFormErrors();

    const name = elements.productName.value.trim();
    const sku = elements.productSku.value.trim();
    const category = elements.productCategory.value.trim();
    const priceInput = elements.productPrice.value.trim();
    const stockInput = elements.productStock.value.trim();
    const thresholdInput = elements.productThreshold.value.trim();
    const price = Number(priceInput);
    const stock = Number(stockInput);
    const threshold = Number(thresholdInput);
    const errors = {};

    if (!name) {
      errors.name = "Product name is required.";
    } else if (name.length > 80) {
      errors.name = "Product name must be 80 characters or fewer.";
    }

    if (!sku) {
      errors.sku = "SKU is required.";
    } else if (sku.length > 32) {
      errors.sku = "SKU must be 32 characters or fewer.";
    } else if (
      products.some(
        (product) => product.id !== editingProductId && product.sku.toUpperCase() === sku.toUpperCase(),
      )
    ) {
      errors.sku = "A product with this SKU already exists.";
    }

    if (!category) {
      errors.category = "Category is required.";
    } else if (category.length > 40) {
      errors.category = "Category must be 40 characters or fewer.";
    }

    if (!priceInput) {
      errors.price = "Price is required.";
    } else if (!Number.isFinite(price) || price < 0) {
      errors.price = "Price must be zero or greater.";
    }

    if (!stockInput) {
      errors.stock = "Stock quantity is required.";
    } else if (!Number.isInteger(stock) || stock < 0) {
      errors.stock = "Stock quantity must be a whole number of zero or greater.";
    }

    if (!thresholdInput) {
      errors.threshold = "Low-stock threshold is required.";
    } else if (!Number.isInteger(threshold) || threshold < 0) {
      errors.threshold = "Threshold must be a whole number of zero or greater.";
    }

    const errorFields = Object.keys(errors);

    if (errorFields.length > 0) {
      errorFields.forEach((fieldName) => setFieldError(fieldName, errors[fieldName]));
      fieldConfig[errorFields[0]].input.focus();
      showToast("Please fix the highlighted fields.", "error");
      return null;
    }

    return {
      name,
      sku: sku.toUpperCase(),
      category,
      price: roundCurrency(price),
      stock,
      threshold,
    };
  }

  function saveProductData(nextProducts) {
    if (!storage.saveProducts(nextProducts)) {
      showToast("Could not save products. LocalStorage may be unavailable.", "error");
      return false;
    }

    products = nextProducts;
    return true;
  }

  elements.productForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const productData = validateProductForm();

    if (!productData) {
      return;
    }

    if (editingProductId) {
      const existingProduct = products.find((product) => product.id === editingProductId);

      if (!existingProduct) {
        closeProductDialog();
        showToast("This product no longer exists. Refresh the page to reload the catalog.", "error");
        return;
      }

      const updatedProduct = { ...existingProduct, ...productData };
      const nextProducts = products.map((product) =>
        product.id === editingProductId ? updatedProduct : product,
      );

      if (!saveProductData(nextProducts)) {
        return;
      }

      const activityTimestamp = new Date().toISOString();
      recordActivity(
        "product-updated",
        `Product "${updatedProduct.name}" (${updatedProduct.sku}) was updated.`,
        {
          entityId: updatedProduct.id,
          entityName: updatedProduct.name,
          timestamp: activityTimestamp,
          dedupeKey: `product-updated:${updatedProduct.id}:${activityTimestamp}`,
        },
      );

      closeProductDialog();
      renderProducts();
      showToast(`"${updatedProduct.name}" updated successfully.`);
      return;
    }

    const newProduct = { id: createProductId(), ...productData };
    const nextProducts = [...products, newProduct];

    if (!saveProductData(nextProducts)) {
      return;
    }

    recordActivity(
      "product-created",
      `Product "${newProduct.name}" (${newProduct.sku}) was created with ${newProduct.stock} ${
        newProduct.stock === 1 ? "unit" : "units"
      } in stock.`,
      {
        entityId: newProduct.id,
        entityName: newProduct.name,
        dedupeKey: `product-created:${newProduct.id}`,
      },
    );

    elements.search.value = "";
    elements.categoryFilter.value = "";
    closeProductDialog();
    renderProducts();
    showToast(`"${newProduct.name}" added successfully.`);
  });

  Object.entries(fieldConfig).forEach(([fieldName, { input, error }]) => {
    input.addEventListener("input", () => {
      if (input.getAttribute("aria-invalid") === "true") {
        input.removeAttribute("aria-invalid");
        error.textContent = "";
      }
    });

    if (fieldName === "sku") {
      input.addEventListener("blur", () => {
        input.value = input.value.trim().toUpperCase();
      });
    }
  });

  /* ------------------------------------------------------------------------
     Delete flow
     ------------------------------------------------------------------------ */
  function openDeleteDialog(product) {
    pendingDeleteId = product.id;
    elements.deleteProductName.textContent = product.name;

    if (!elements.deleteDialog.open) {
      elements.deleteDialog.showModal();
    }

    syncBodyModalState();
    window.requestAnimationFrame(() => elements.deleteCancelButton.focus());
  }

  function closeDeleteDialog() {
    if (elements.deleteDialog.open) {
      elements.deleteDialog.close();
    }
  }

  elements.deleteCancelButton.addEventListener("click", closeDeleteDialog);

  elements.deleteConfirmButton.addEventListener("click", () => {
    const product = products.find((item) => item.id === pendingDeleteId);

    if (!product) {
      closeDeleteDialog();
      showToast("This product no longer exists.", "error");
      return;
    }

    const nextProducts = products.filter((item) => item.id !== pendingDeleteId);

    if (!saveProductData(nextProducts)) {
      return;
    }

    recordActivity(
      "product-deleted",
      `Product "${product.name}" (${product.sku}) was deleted.`,
      {
        entityId: product.id,
        entityName: product.name,
        dedupeKey: `product-deleted:${product.id}`,
      },
    );

    if (nextProducts.length === 0) {
      elements.search.value = "";
      elements.categoryFilter.value = "";
    }

    closeDeleteDialog();
    renderProducts();
    showToast(`"${product.name}" deleted successfully.`);
  });

  elements.deleteDialog.addEventListener("close", () => {
    pendingDeleteId = null;
    syncBodyModalState();
  });

  elements.productDialog.addEventListener("close", syncBodyModalState);

  [elements.productDialog, elements.deleteDialog].forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        if (dialog === elements.productDialog) {
          closeProductDialog();
        } else {
          closeDeleteDialog();
        }
      }
    });
  });

  /* ------------------------------------------------------------------------
     Catalog interactions
     ------------------------------------------------------------------------ */
  document.querySelectorAll("[data-open-product-dialog]").forEach((button) => {
    button.addEventListener("click", () => openProductDialog());
  });

  document.querySelectorAll("[data-close-product-dialog]").forEach((button) => {
    button.addEventListener("click", closeProductDialog);
  });

  elements.tableBody.addEventListener("click", (event) => {
    const actionButton = event.target.closest("button[data-action]");

    if (!actionButton) {
      return;
    }

    const product = products.find((item) => item.id === actionButton.dataset.productId);

    if (!product) {
      return;
    }

    if (actionButton.dataset.action === "edit") {
      openProductDialog(product);
    } else if (actionButton.dataset.action === "delete") {
      openDeleteDialog(product);
    }
  });

  elements.search.addEventListener("input", renderProducts);
  elements.categoryFilter.addEventListener("change", renderProducts);
  elements.sort.addEventListener("change", renderProducts);
  elements.clearFilters.addEventListener("click", clearFilters);
  elements.emptyClearButton.addEventListener("click", clearFilters);

  window.addEventListener(storage.PRODUCTS_CHANGED_EVENT, () => {
    products = loadProducts();
    renderProducts();
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== storage.PRODUCTS_KEY) {
      return;
    }

    products = loadProducts();
    renderProducts();
    showToast("Product catalog refreshed from another tab.");
  });

  /* ------------------------------------------------------------------------
     Initialization
     ------------------------------------------------------------------------ */
  window.addEventListener("stockflow:route-changed", (event) => {
    if (!event.detail || event.detail.route !== "products" || hasInitialized) {
      return;
    }

    // Keep the skeleton visible for the first painted frame of this route.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(renderProducts);
    });
  });

  if (!storage.isAvailable()) {
    elements.storageStatus.classList.add("catalog-footer__storage--warning");
    elements.storageStatus.querySelector(".live-dot").classList.add("live-dot--muted");
    elements.storageStatusText.textContent = "LocalStorage unavailable — changes cannot be saved";
  }
})();

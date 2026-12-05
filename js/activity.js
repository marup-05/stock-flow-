/* ==========================================================================
   StockFlow - Activity log
   Records successful workspace changes and renders the searchable activity
   timeline. Other modules write through the shared activity logger.
   ========================================================================== */

(() => {
  "use strict";
                
  const storage = window.StockFlowStorage;
  const activityPage = document.getElementById("activity");

  if (!storage || !activityPage) {
    return;
  }                  

  const elements = {
    toolbar: document.getElementById("activityToolbar"),
    skeleton: document.getElementById("activitySkeleton"),
    list: document.getElementById("activityList"),
    search: document.getElementById("activitySearch"),
    typeFilter: document.getElementById("activityTypeFilter"),
    clearFilters: document.getElementById("activityClearFilters"),            
    empty: document.getElementById("activityEmpty"),
    emptyTitle: document.getElementById("activityEmptyTitle"),
    emptyText: document.getElementById("activityEmptyText"),
    emptyClear: document.getElementById("activityEmptyClear"),            
    countLabel: document.getElementById("activityCountLabel"),
    storageStatus: document.getElementById("activityStorageStatus"),
    storageStatusText: document.getElementById("activityStorageStatusText"),
  };

  const requiredElements = [
    elements.toolbar,
    elements.skeleton,
    elements.list,
    elements.search,
    elements.typeFilter,
    elements.clearFilters,
    elements.empty,
    elements.emptyTitle,
    elements.emptyText,
    elements.emptyClear,
    elements.countLabel,
    elements.storageStatus,
    elements.storageStatusText,
  ];

  if (requiredElements.some((element) => !element)) {
    return;
  }

  const DATETIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const ACTIVITY_TYPES = {
    "product-created": {
      label: "Product created",
      icon: "icon-products",
    },
    "product-updated": {
      label: "Product updated",
      icon: "icon-edit",
    },
    "product-deleted": {
      label: "Product deleted",
      icon: "icon-trash",
    },
    "stock-increased": {
      label: "Stock increased",
      icon: "icon-trend-up",
    },
    "stock-decreased": {
      label: "Stock decreased",
      icon: "icon-minus",
    },
    "order-created": {
      label: "Order created",
      icon: "icon-orders",
    },
    "order-status-changed": {
      label: "Order status changed",
      icon: "icon-activity",
    },
    "order-cancelled": {
      label: "Order cancelled",
      icon: "icon-ban",
    },
  };
  const HTML_ESCAPES = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  let activities = [];
  let hasInitialized = false;

  /* ------------------------------------------------------------------------
     Data helpers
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

  function normalizeActivity(rawActivity) {
    if (!rawActivity || typeof rawActivity !== "object") {
      return null;
    }

    const id = typeof rawActivity.id === "string" ? rawActivity.id.trim() : "";
    const type = typeof rawActivity.type === "string" ? rawActivity.type.trim() : "";
    const description =
      typeof rawActivity.description === "string" ? rawActivity.description.trim() : "";
    const timestampDate = new Date(rawActivity.timestamp);

    if (!id || !ACTIVITY_TYPES[type] || !description || Number.isNaN(timestampDate.getTime())) {
      return null;
    }

    const timestamp = timestampDate.toISOString();
    const suppliedDedupeKey =
      typeof rawActivity.dedupeKey === "string" ? rawActivity.dedupeKey.trim() : "";
    const entityId = typeof rawActivity.entityId === "string" ? rawActivity.entityId.trim() : "";
    const entityName =
      typeof rawActivity.entityName === "string" ? rawActivity.entityName.trim() : "";

    return {
      id,
      type,
      description,
      timestamp,
      dedupeKey: suppliedDedupeKey || `${type}:${timestamp}:${description}`,
      entityId,
      entityName,
    };
  }

  function sortActivities(activityList) {
    return [...activityList].sort(
      (first, second) => new Date(second.timestamp) - new Date(first.timestamp),
    );
  }

  function getStoredActivities() {
    const sortedActivities = sortActivities(
      storage.getActivities().map(normalizeActivity).filter(Boolean),
    );
    const seenIds = new Set();
    const seenDedupeKeys = new Set();

    return sortedActivities.filter((activity) => {
      if (seenIds.has(activity.id) || seenDedupeKeys.has(activity.dedupeKey)) {
        return false;
      }

      seenIds.add(activity.id);
      seenDedupeKeys.add(activity.dedupeKey);
      return true;
    });
  }

  function normalizeActivityInput(rawActivity) {
    if (!rawActivity || typeof rawActivity !== "object") {
      return null;
    }

    return normalizeActivity({
      ...rawActivity,
      id: rawActivity.id || createEntityId("act"),
      timestamp: rawActivity.timestamp || new Date().toISOString(),
    });
  }

  function logActivity(rawActivity) {
    const activity = normalizeActivityInput(rawActivity);

    if (!activity) {
      return false;
    }

    const existingActivities = getStoredActivities();

    if (
      existingActivities.some(
        (existingActivity) =>
          existingActivity.id === activity.id || existingActivity.dedupeKey === activity.dedupeKey,
      )
    ) {
      return false;
    }

    const nextActivities = sortActivities([activity, ...existingActivities]);
    return storage.saveActivities(nextActivities);
  }

  function getVisibleActivities() {
    const searchTerm = elements.search.value.trim().toLowerCase();
    const selectedType = elements.typeFilter.value;

    return activities.filter((activity) => {
      const typeMeta = ACTIVITY_TYPES[activity.type];
      const matchesSearch =
        !searchTerm ||
        activity.description.toLowerCase().includes(searchTerm) ||
        typeMeta.label.toLowerCase().includes(searchTerm) ||
        activity.entityName.toLowerCase().includes(searchTerm);
      const matchesType = !selectedType || activity.type === selectedType;

      return matchesSearch && matchesType;
    });
  }

  function hasActiveFilters() {
    return Boolean(elements.search.value.trim() || elements.typeFilter.value);
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */
  function formatActivityTime(timestamp) {
    return DATETIME_FORMATTER.format(new Date(timestamp));
  }

  function activityItemTemplate(activity) {
    const typeMeta = ACTIVITY_TYPES[activity.type];
    const description = escapeHtml(activity.description);
    const formattedTime = escapeHtml(formatActivityTime(activity.timestamp));

    return `
      <li class="activity-item" data-activity-type="${activity.type}">
        <span class="activity-item__icon activity-item__icon--${activity.type}" aria-hidden="true">
          <svg class="icon"><use href="#${typeMeta.icon}"></use></svg>
        </span>
        <div class="activity-item__content">
          <div class="activity-item__header">
            <p class="activity-item__description">${description}</p>
            <span class="activity-type activity-type--${activity.type}">${typeMeta.label}</span>
          </div>
          <time class="activity-item__time" datetime="${escapeHtml(activity.timestamp)}">${formattedTime}</time>
        </div>
      </li>
    `;
  }

  function renderActivities() {
    elements.skeleton.hidden = true;
    hasInitialized = true;

    if (activities.length === 0) {
      elements.search.value = "";
      elements.typeFilter.value = "";
    }

    const visibleActivities = getVisibleActivities();
    const hasActivities = activities.length > 0;
    const filtersActive = hasActiveFilters();

    elements.toolbar.hidden = !hasActivities;
    elements.clearFilters.hidden = !filtersActive;
    elements.emptyClear.hidden = true;

    if (!hasActivities) {
      elements.list.replaceChildren();
      elements.list.hidden = true;
      elements.empty.hidden = false;
      elements.emptyTitle.textContent = "No activity yet";
      elements.emptyText.textContent =
        "Successful product, inventory, and order changes will appear here as you use StockFlow.";
      elements.countLabel.textContent = "0 activities";
      return;
    }

    if (visibleActivities.length === 0) {
      elements.list.replaceChildren();
      elements.list.hidden = true;
      elements.empty.hidden = false;
      elements.emptyTitle.textContent = "No matching activity";
      elements.emptyText.textContent =
        "Try a different search term or activity type, or clear your filters to see the full timeline.";
      elements.emptyClear.hidden = false;
      elements.countLabel.textContent = `0 of ${activities.length} activities`;
      return;
    }

    elements.empty.hidden = true;
    elements.list.hidden = false;
    elements.list.innerHTML = visibleActivities.map(activityItemTemplate).join("");
    elements.countLabel.textContent =
      visibleActivities.length === activities.length
        ? `${activities.length} ${activities.length === 1 ? "activity" : "activities"}`
        : `${visibleActivities.length} of ${activities.length} activities`;
  }

  /* ------------------------------------------------------------------------
     Filters
     ------------------------------------------------------------------------ */
  function clearFilters() {
    elements.search.value = "";
    elements.typeFilter.value = "";
    renderActivities();

    if (!elements.toolbar.hidden) {
      elements.search.focus();
    }
  }

  elements.search.addEventListener("input", renderActivities);
  elements.typeFilter.addEventListener("change", renderActivities);
  elements.clearFilters.addEventListener("click", clearFilters);
  elements.emptyClear.addEventListener("click", clearFilters);

  /* ------------------------------------------------------------------------
     Synchronization and initialization
     ------------------------------------------------------------------------ */
  window.addEventListener(storage.ACTIVITIES_CHANGED_EVENT, () => {
    activities = getStoredActivities();
    renderActivities();
  });

  window.addEventListener("storage", (event) => {
    if (event.key === storage.ACTIVITIES_KEY) {
      activities = getStoredActivities();
      renderActivities();
    }
  });

  window.StockFlowActivityLog = Object.freeze({ log: logActivity });

  window.addEventListener("stockflow:route-changed", (event) => {
    if (!event.detail || event.detail.route !== "activity" || hasInitialized) {
      return;
    }

    // Keep the skeleton visible for the first painted frame of this route.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        activities = getStoredActivities();
        renderActivities();
      });
    });
  });

  if (!storage.isAvailable()) {
    elements.storageStatus.classList.add("catalog-footer__storage--warning");
    elements.storageStatus.querySelector(".live-dot").classList.add("live-dot--muted");
    elements.storageStatusText.textContent =
      "LocalStorage unavailable — activity cannot be saved";
  }
})();

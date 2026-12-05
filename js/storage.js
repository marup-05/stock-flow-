/* ==========================================================================
   StockFlow - LocalStorage data layer
   Keeps browser persistence isolated from UI modules.
   ========================================================================== */

(() => {
  "use strict";

  const PRODUCTS_KEY = "stockflow.products";
  const STOCK_HISTORY_KEY = "stockflow.stockHistory";
  const ORDERS_KEY = "stockflow.orders";
  const ACTIVITIES_KEY = "stockflow.activities";
  const PRODUCTS_CHANGED_EVENT = "stockflow:products-changed";
  const STOCK_HISTORY_CHANGED_EVENT = "stockflow:stock-history-changed";
  const ORDERS_CHANGED_EVENT = "stockflow:orders-changed";
  const ACTIVITIES_CHANGED_EVENT = "stockflow:activities-changed";

  function readValue(key, fallback) {
    try {
      const rawValue = window.localStorage.getItem(key);
      return rawValue === null ? fallback : JSON.parse(rawValue);
    } catch (error) {
      return fallback;
    }
  }

  function getProducts() {
    const storedProducts = readValue(PRODUCTS_KEY, []);
    return Array.isArray(storedProducts) ? storedProducts : [];
  }

  function saveProducts(products) {
    try {
      window.localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
      window.dispatchEvent(new CustomEvent(PRODUCTS_CHANGED_EVENT));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getStockHistory() {
    const storedHistory = readValue(STOCK_HISTORY_KEY, []);
    return Array.isArray(storedHistory) ? storedHistory : [];
  }

  function saveStockHistory(history) {
    try {
      window.localStorage.setItem(STOCK_HISTORY_KEY, JSON.stringify(history));
      window.dispatchEvent(new CustomEvent(STOCK_HISTORY_CHANGED_EVENT));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getOrders() {
    const storedOrders = readValue(ORDERS_KEY, []);
    return Array.isArray(storedOrders) ? storedOrders : [];
  }

  function saveOrders(orders) {
    try {
      window.localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
      window.dispatchEvent(new CustomEvent(ORDERS_CHANGED_EVENT));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getActivities() {
    const storedActivities = readValue(ACTIVITIES_KEY, []);
    return Array.isArray(storedActivities) ? storedActivities : [];
  }

  function saveActivities(activities) {
    try {
      window.localStorage.setItem(ACTIVITIES_KEY, JSON.stringify(activities));
      window.dispatchEvent(new CustomEvent(ACTIVITIES_CHANGED_EVENT));
      return true;
    } catch (error) {
      return false;
    }
  }

  function isAvailable() {
    const testKey = "__stockflow_storage_test__";

    try {
      window.localStorage.setItem(testKey, "1");
      window.localStorage.removeItem(testKey);
      return true;
    } catch (error) {
      return false;
    }
  }

  window.StockFlowStorage = Object.freeze({
    PRODUCTS_KEY,
    STOCK_HISTORY_KEY,
    ORDERS_KEY,
    ACTIVITIES_KEY,
    PRODUCTS_CHANGED_EVENT,
    STOCK_HISTORY_CHANGED_EVENT,
    ORDERS_CHANGED_EVENT,
    ACTIVITIES_CHANGED_EVENT,
    getProducts,
    saveProducts,
    getStockHistory,
    saveStockHistory,
    getOrders,
    saveOrders,
    getActivities,
    saveActivities,
    isAvailable,
  });
})();

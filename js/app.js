/* ==========================================================================
   StockFlow - application shell
   Handles hash-based SPA navigation and the responsive sidebar.
   ========================================================================== */

(() => {
  "use strict";

  const DEFAULT_ROUTE = "dashboard";

  const routes = {
    dashboard: {
      title: "Dashboard",
      subtitle: "Monitor stock, orders, and revenue at a glance.",
      documentTitle: "Dashboard · StockFlow",
    },
    products: {
      title: "Products",
      subtitle: "Organize and manage your complete product catalog.",
      documentTitle: "Products · StockFlow",
    },
    inventory: {
      title: "Inventory",
      subtitle: "Track stock levels and keep products available.",
      documentTitle: "Inventory · StockFlow",
    },
    orders: {
      title: "Orders",
      subtitle: "Follow customer orders from placement to delivery.",
      documentTitle: "Orders · StockFlow",
    },
    activity: {
      title: "Activity",
      subtitle: "Review recent changes across your workspace.",
      documentTitle: "Activity · StockFlow",
    },
  };

  const sidebar = document.getElementById("sidebar");
  const sidebarToggle = document.getElementById("sidebarToggle");
  const sidebarClose = document.getElementById("sidebarClose");
  const sidebarOverlay = document.getElementById("sidebarOverlay");
  const navLinks = Array.from(document.querySelectorAll(".nav-link[data-route]"));
  const pages = Array.from(document.querySelectorAll(".page[data-page]"));
  const pageTitle = document.getElementById("pageTitle");
  const pageSubtitle = document.getElementById("pageSubtitle");
  const breadcrumbCurrent = document.getElementById("breadcrumbCurrent");
  const routeAnnouncer = document.getElementById("routeAnnouncer");
  const mainContent = document.getElementById("main-content");

  const mobileQuery = window.matchMedia("(max-width: 900px)");
  let currentRoute = null;

  /* ------------------------------------------------------------------------
     Routing
     ------------------------------------------------------------------------ */
  function getHashRoute() {
    const hash = window.location.hash.replace(/^#/, "").toLowerCase();
    return Object.prototype.hasOwnProperty.call(routes, hash) ? hash : null;
  }

  function replaceHash(route) {
    try {
      window.history.replaceState(null, "", `#${route}`);
    } catch (error) {
      // Fallback for environments where replaceState is restricted.
      window.location.hash = route;
    }
  }

  function renderRoute(route) {
    const meta = routes[route];
    const isRouteChange = currentRoute !== null && currentRoute !== route;
    const focusMainAfterRender = isRouteChange && mobileQuery.matches;

    pages.forEach((page) => {
      page.hidden = page.dataset.page !== route;
    });

    navLinks.forEach((link) => {
      const isActive = link.dataset.route === route;
      link.classList.toggle("is-active", isActive);

      if (isActive) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    pageTitle.textContent = meta.title;
    pageSubtitle.textContent = meta.subtitle;
    breadcrumbCurrent.textContent = meta.title;
    routeAnnouncer.textContent = `${meta.title} section loaded.`;
    document.title = meta.documentTitle;

    currentRoute = route;

    // Let feature modules initialize or animate their first visible render.
    window.dispatchEvent(
      new CustomEvent("stockflow:route-changed", { detail: { route } }),
    );

    closeSidebar();

    if (isRouteChange) {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }

    if (focusMainAfterRender) {
      mainContent.focus({ preventScroll: true });
    }
  }

  function handleRoute() {
    const requestedRoute = getHashRoute();
    const route = requestedRoute || DEFAULT_ROUTE;

    // Keep the URL predictable for empty or unknown hashes.
    if (!requestedRoute || window.location.hash !== `#${route}`) {
      replaceHash(route);
    }

    renderRoute(route);
  }

  /* ------------------------------------------------------------------------
     Responsive sidebar
     ------------------------------------------------------------------------ */
  function openSidebar() {
    sidebar.classList.add("is-open");
    sidebarOverlay.classList.add("is-visible");
    sidebarOverlay.setAttribute("aria-hidden", "false");
    sidebarToggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("nav-open");

    const firstLink = sidebar.querySelector(".nav-link");
    if (firstLink) {
      firstLink.focus({ preventScroll: true });
    }
  }

  function closeSidebar({ returnFocus = false } = {}) {
    const wasOpen = sidebar.classList.contains("is-open");

    sidebar.classList.remove("is-open");
    sidebarOverlay.classList.remove("is-visible");
    sidebarOverlay.setAttribute("aria-hidden", "true");
    sidebarToggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("nav-open");

    if (wasOpen && returnFocus && mobileQuery.matches) {
      sidebarToggle.focus({ preventScroll: true });
    }
  }

  sidebarToggle.addEventListener("click", () => {
    if (sidebar.classList.contains("is-open")) {
      closeSidebar({ returnFocus: true });
    } else {
      openSidebar();
    }
  });

  sidebarClose.addEventListener("click", () => {
    closeSidebar({ returnFocus: true });
  });

  sidebarOverlay.addEventListener("click", () => {
    closeSidebar({ returnFocus: true });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
      closeSidebar({ returnFocus: true });
    }
  });

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      const wasOpen = sidebar.classList.contains("is-open");
      const clickedCurrentRoute = link.getAttribute("href") === window.location.hash;

      closeSidebar();

      // The hashchange handler moves focus for new routes. Handle the
      // already-active route here so focus never stays in a closed sidebar.
      if (wasOpen && clickedCurrentRoute && mobileQuery.matches) {
        mainContent.focus({ preventScroll: true });
      }
    });
  });

  const handleViewportChange = (event) => {
    if (event.matches) {
      closeSidebar();
    }
  };

  if (typeof mobileQuery.addEventListener === "function") {
    mobileQuery.addEventListener("change", handleViewportChange);
  } else {
    mobileQuery.addListener(handleViewportChange);
  }

  /* ------------------------------------------------------------------------
     Header metadata
     ------------------------------------------------------------------------ */
  function setCurrentDate() {
    const now = new Date();
    const dateLabel = document.querySelector("[data-current-date]");
    const yearLabel = document.querySelector("[data-current-year]");

    if (dateLabel) {
      dateLabel.textContent = new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(now);
    }

    if (yearLabel) {
      yearLabel.textContent = String(now.getFullYear());
    }
  }

  /* ------------------------------------------------------------------------
     Start the app
     ------------------------------------------------------------------------ */
  setCurrentDate();
  handleRoute();

  window.addEventListener("hashchange", handleRoute);
})();

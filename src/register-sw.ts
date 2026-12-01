import { registerSW } from "virtual:pwa-register";

const isPreviewHostname = (hostname: string) => {
  if (hostname === "lovableproject.com" || hostname.endsWith(".lovableproject.com")) return true;
  if (hostname === "lovableproject-dev.com" || hostname.endsWith(".lovableproject-dev.com")) return true;
  if (hostname === "beta.lovable.dev" || hostname.endsWith(".beta.lovable.dev")) return true;
  if (["lovable.app", "gpt-eng.com", "gptengineer.run"].some(domain => hostname === `project--5adc5ea4-f194-4d78-8ed3-b12ab7f3df09-dev.${domain}`)) return true;
  if (hostname === "id-preview--5adc5ea4-f194-4d78-8ed3-b12ab7f3df09.lovable.app") return true;

  const previewDomain = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"]
    .some(domain => hostname.endsWith(domain));
  const firstLabel = hostname.split(".")[0];
  return previewDomain && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(firstLabel);
};

const unregisterAppWorkers = async () => {
  if (!("serviceWorker" in navigator)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    registrations
      .filter(registration => /\/(?:sw|service-worker)\.js$/.test(new URL(registration.active?.scriptURL || registration.installing?.scriptURL || registration.waiting?.scriptURL || location.origin + "/sw.js").pathname))
      .map(registration => registration.unregister()),
  );
};

const hostname = window.location.hostname.toLowerCase();
const shouldRefuse = !import.meta.env.PROD
  || window.self !== window.top
  || isPreviewHostname(hostname)
  || new URLSearchParams(window.location.search).get("sw") === "off";

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;
const VISIBILITY_THROTTLE_MS = 60 * 1000;

const isActiveStudyOrFormRoute = (pathname: string): boolean => {
  return (
    /^\/quiz\/.+\/(multiple|writing|matching|random|ai|sentence)/.test(pathname) ||
    /^\/study\//.test(pathname) ||
    pathname === "/vocabularies/new" ||
    /^\/vocabularies\/.+\/edit$/.test(pathname)
  );
};

if (shouldRefuse) {
  void unregisterAppWorkers();
} else if ("serviceWorker" in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;
  let pendingReload = false;

  const tryReloadForUpdate = () => {
    if (refreshing || !pendingReload) return;
    if (isActiveStudyOrFormRoute(window.location.pathname)) return;
    refreshing = true;
    window.location.reload();
  };

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController) return;
    pendingReload = true;
    tryReloadForUpdate();
  });

  window.addEventListener("popstate", tryReloadForUpdate);
  const origPushState = window.history.pushState.bind(window.history);
  window.history.pushState = (...args) => {
    origPushState(...args);
    tryReloadForUpdate();
  };
  const origReplaceState = window.history.replaceState.bind(window.history);
  window.history.replaceState = (...args) => {
    origReplaceState(...args);
    tryReloadForUpdate();
  };

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      let lastCheckAt = Date.now();
      const checkForUpdate = () => {
        if (!navigator.onLine) return;
        lastCheckAt = Date.now();
        void registration.update().catch(() => {});
      };

      void checkForUpdate();

      window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
      window.addEventListener("online", checkForUpdate);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && Date.now() - lastCheckAt >= VISIBILITY_THROTTLE_MS) {
          checkForUpdate();
        }
      });
    },
  });
}

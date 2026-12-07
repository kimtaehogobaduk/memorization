import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const isPlaceholder = (val: string | undefined, placeholders: string[]) =>
    !val || placeholders.includes(val.trim());

  const backendUrl = !isPlaceholder(env.VITE_SUPABASE_URL, ["https://your-project.supabase.co"])
    ? env.VITE_SUPABASE_URL
    : "https://blrtzldmsktzrxpbogfu.supabase.co";
  const publishableKey = !isPlaceholder(env.VITE_SUPABASE_PUBLISHABLE_KEY, ["your-anon-key"])
    ? env.VITE_SUPABASE_PUBLISHABLE_KEY
    : "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJscnR6bGRtc2t0enJ4cGJvZ2Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI3OTA2MzMsImV4cCI6MjA4ODM2NjYzM30.b9mNlriXMzI8j_bID0kZDSfX4nwQ9Y9orlYzVDvKQi8";
  const projectId = !isPlaceholder(env.VITE_SUPABASE_PROJECT_ID, ["your-project-id"])
    ? env.VITE_SUPABASE_PROJECT_ID
    : "blrtzldmsktzrxpbogfu";

  process.env.VITE_SUPABASE_URL = backendUrl;
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = publishableKey;
  process.env.VITE_SUPABASE_PROJECT_ID = projectId;

  return {
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(backendUrl),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(publishableKey),
      "import.meta.env.VITE_SUPABASE_PROJECT_ID": JSON.stringify(projectId),
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
      watch: {
        ignored: ["**/data/**"],
      },
    },
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: null,
        manifest: false,
        filename: "sw.js",
        devOptions: { enabled: false },
        includeAssets: ["icons/favicon.png", "icons/apple-touch-icon.png", "templates/vocabulary-template.xlsx"],
        workbox: {
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          globPatterns: ["**/*.{js,css,html,png,jpg,svg,webmanifest,xlsx}"],
          globIgnores: ["splash/**"],
          navigateFallback: null,
          runtimeCaching: [
            {
              urlPattern: ({ request, sameOrigin, url }) => sameOrigin && request.mode === "navigate" && !url.pathname.startsWith("/~oauth"),
              handler: "NetworkFirst",
              options: {
                cacheName: "app-navigations",
                networkTimeoutSeconds: 4,
                precacheFallback: { fallbackURL: "/index.html" },
              },
            },
            {
              urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/assets\/.+-[A-Za-z0-9_-]{8,}\./.test(url.pathname),
              handler: "CacheFirst",
              options: {
                cacheName: "hashed-build-assets",
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});

import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";

/**
 * Sign-in tokens live in the tab's storage, so an injected script could read
 * them. The built page therefore only runs its own scripts and only connects to
 * the API and Supabase. It is a meta tag so it ships with the build and needs
 * no hosting configuration.
 */
function contentSecurityPolicy(apiBaseUrl: string): Plugin {
  const api = /^https?:/.test(apiBaseUrl) ? new URL(apiBaseUrl).origin : "";
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const policy = [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          `connect-src 'self' ${api} https://*.supabase.co`,
          `frame-src 'self' blob: ${api}`,
          "object-src 'self' blob:",
          "base-uri 'self'",
          "form-action 'self'",
        ].map((rule) => rule.replace(/\s+/g, " ").trim()).join("; ");
        return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), contentSecurityPolicy(loadEnv(mode, ".", "VITE_").VITE_API_BASE_URL ?? "")],
  resolve: {
    alias: {
      "@": decodeURIComponent(new URL("./src", import.meta.url).pathname),
    },
  },
  server: {
    port: 5173,
  },
}));

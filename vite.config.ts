import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { firebaseConfig } from "./src/config.ts";

// GitHub Pages cannot send headers, so the built page carries its own security policy.
function contentSecurityPolicy(): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self' https://apis.google.com",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.github.com",
    `frame-src https://${firebaseConfig.authDomain}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: policy }, injectTo: "head-prepend" }],
  };
}

export default defineConfig({
  // Relative paths, so the site works under any repository name.
  base: "./",
  plugins: [react(), contentSecurityPolicy()],
});

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "url";
import { resolve } from "path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "/",
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5198,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
        credentials: "include",
        headers: {
          "x-vercerta-proxy": "ns^#bBdERPBovo2LQ6d#pGxGSH2KOnMYtka#29-#cuoV9OkP*SDUft&GtDiH3QRV",
          "x-vercerta-runtime": "local",
        },
      },
    },
  },
});

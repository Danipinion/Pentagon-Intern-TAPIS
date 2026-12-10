import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:8001",
        changeOrigin: true,
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "autoUpdate",
      manifest: {
        name: "TAPIS · Tapis Keruhnya Informasi",
        short_name: "TAPIS",
        description:
          "Aplikasi verifikasi pesan berantai, tautan, PDF, gambar, dan video untuk mendeteksi hoaks, AI sintetik, dan phishing.",
        start_url: "/",
        display: "standalone",
        background_color: "#F7F8FA",
        theme_color: "#D91E24",
        icons: [
          {
            src: "/tapis-icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
        share_target: {
          action: "/share-target",
          method: "POST",
          enctype: "multipart/form-data",
          params: {
            title: "title",
            text: "text",
            url: "url",
            files: [
              {
                name: "media",
                accept: ["image/*", "video/*", "application/pdf"],
              },
            ],
          },
        },
      },
    }),
  ],
});

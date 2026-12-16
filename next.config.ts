import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Envio de documentos (PDF, XML) pelo portal e pela equipe
    serverActions: { bodySizeLimit: "10mb" },
  },
  // Gera o CSS do Tailwind (sem isto as páginas ficam sem estilo)
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

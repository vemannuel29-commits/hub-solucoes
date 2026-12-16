import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Envio de documentos (PDF, XML) pelo portal e pela equipe
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;

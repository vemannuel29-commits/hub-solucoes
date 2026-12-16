import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Hub de Soluções | Forte Contabilidade",
  description: "Área do colaborador e área do cliente do escritório",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body className="min-h-screen bg-slate-100/70 font-sans text-slate-800 antialiased">{children}</body>
    </html>
  );
}

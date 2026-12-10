import type { Metadata } from "next";
import { Archivo_Black, Space_Mono } from "next/font/google";
import "./globals.css";

// Estilo "Bodega": títulos pesados + texto monoespaciado de etiqueta
const display = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--font-display" });
const mono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Perzho",
  description: "Tenis, ropa deportiva y streetwear. Piezas únicas, pídelas por WhatsApp.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body suppressHydrationWarning className={`${display.variable} ${mono.variable}`}>{children}</body>
    </html>
  );
}
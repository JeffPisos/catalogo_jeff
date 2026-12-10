import type { Metadata } from "next";
import { Archivo_Black, Space_Mono, Inter } from "next/font/google";
import "./globals.css";

const display = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--font-display" });
const sans = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-sans" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Perzho",
  description: "Tenis, ropa deportiva y streetwear. Piezas únicas, pídelas por WhatsApp.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={`${display.variable} ${sans.variable} ${inter.variable}`}>
        {children}
      </body>
    </html>
  );
}
import type { Metadata } from "next";
import { Rock_Salt, Allerta_Stencil, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

const spray = Rock_Salt({ subsets: ["latin"], weight: "400", variable: "--font-spray" });
const stencil = Allerta_Stencil({ subsets: ["latin"], weight: "400", variable: "--font-stencil" });
const sans = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Perzho",
  description: "Tenis, ropa deportiva y streetwear. Piezas únicas, pídelas por WhatsApp.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={`${spray.variable} ${stencil.variable} ${sans.variable}`}>{children}</body>
    </html>
  );
}
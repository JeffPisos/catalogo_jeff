import { supabase } from "@/lib/supabase";

export const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
export const num = (s: string) => parseInt(s.replace(/\D/g, ""), 10) || 0;

const ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
export function sizeRank(size: string) {
  const i = ORDER.indexOf(size.toUpperCase());
  if (i >= 0) return i;
  const n = parseFloat(size);
  return isNaN(n) ? 1000 : 100 + n;
}

export const CLOTHES = ["XS", "S", "M", "L", "XL", "XXL"];
export const SHOES = Array.from({ length: 17 }, (_, i) => String(5 + i * 0.5)); // 5 a 13, talla americana
export function sizesFor(categoryName: string) {
  const n = categoryName.toLowerCase();
  if (n.includes("zapato")) return SHOES;
  if (n.includes("accesorio")) return ["Única"];
  return CLOTHES;
}

export type Variant = { id: string; size: string; stock: number };
export type Category = { id: number; name: string };
export type AdminProduct = {
  id: string;
  name: string;
  description: string | null;
  category_id: number | null;
  subcategory: string | null;
  gender: "hombre" | "mujer" | "unisex" | null;
  price: number;
  cost: number | null;
  image_url: string | null;
  active: boolean;
  created_at: string;
  variants: Variant[];
  product_images: { id: string; url: string; position: number }[];
};

export const PRODUCT_SELECT =
  "id, name, description, category_id, subcategory, gender, price, cost, image_url, active, created_at, variants(id, size, stock), product_images(id, url, position)";

export const field =
  "w-full rounded-xl border-2 border-transparent bg-[#f3f4f7] px-3 py-2.5 outline-none focus:border-[#2b3bff]";
export const btnDark =
  "rounded-full bg-[#10122b] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40";
export const btnLight =
  "rounded-full bg-black/[0.07] px-4 py-2.5 text-sm font-semibold hover:bg-black/10 disabled:opacity-40";
export const card = "rounded-2xl bg-white p-4 sm:p-5";
export const labelCls = "mb-1.5 block text-sm font-semibold";

// Recorta al centro en cuadrado y convierte a WebP
export async function toSquare(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const out = Math.min(1200, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  canvas.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo procesar la foto."))), "image/webp", 0.85)
  );
}

export async function uploadPhoto(file: File): Promise<string> {
  const blob = await toSquare(file);
  const path = `${crypto.randomUUID()}.webp`;
  const up = await supabase.storage.from("products").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
  if (up.error) throw up.error;
  return supabase.storage.from("products").getPublicUrl(path).data.publicUrl;
}

// Borra el archivo de Storage (si falla, no pasa nada: solo queda un archivo huérfano)
export async function removeStoredPhoto(url: string) {
  const path = url.split("/products/")[1]?.split("?")[0];
  if (path) await supabase.storage.from("products").remove([decodeURIComponent(path)]);
}

export function friendlyError(e: unknown) {
  const m = (e as { message?: string })?.message ?? "Error inesperado.";
  if (m.includes("check constraint") || m.includes("stock_check")) return "No hay stock suficiente.";
  if (m.includes("foreign key"))
    return "Tiene ventas registradas y no se puede eliminar. Déjalo en 0 de stock o quítalo del catálogo.";
  return m;
}

export function ck(r: { error: { message: string } | null }) {
  if (r.error) throw r.error;
}
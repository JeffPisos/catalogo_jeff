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
  is_new: boolean | null;
  has_box: boolean | null;
  coming_soon: boolean;
  expected_sizes: string[] | null;
  created_at: string;
  variants: Variant[];
  product_images: { id: string; url: string; position: number }[];
};

export const PRODUCT_SELECT =
  "id, name, description, category_id, subcategory, gender, price, cost, image_url, active, coming_soon, expected_sizes, is_new, has_box, created_at, variants(id, size, stock), product_images(id, url, position)";

export const field =
  "w-full rounded-xl border border-transparent bg-[#f5f5f7] px-3.5 py-3 text-base outline-none placeholder:text-[#8e8e93] focus:border-[#0071e3] focus:bg-white";
export const btnDark =
  "rounded-full bg-[#0071e3] px-5 py-2.5 text-[15px] font-semibold text-white transition-all hover:bg-[#0077ed] active:scale-[0.98] disabled:opacity-40";
export const btnLight =
  "rounded-full bg-[#0071e3]/10 px-5 py-2.5 text-[15px] font-semibold text-[#0071e3] transition-all hover:bg-[#0071e3]/15 active:scale-[0.98] disabled:opacity-40";
export const card = "rounded-[20px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5";
export const labelCls = "mb-1.5 block text-[13px] font-medium text-[#6e6e73]";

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

// ---------------------------------------------------------------------------
// Estudio de fotos: quita el fondo, centra la prenda y la pone sobre un fondo
// uniforme con una sombra suave. Así todas las fotos del catálogo se ven iguales.
// Todo pasa en el navegador (no se envía la foto a ningún servicio externo).
// La primera vez descarga el modelo de recorte (unos segundos) y luego queda en caché.
// ---------------------------------------------------------------------------
export const PHOTO_BG = "#f4f1ea"; // color del fondo (papel de la tienda)
const PHOTO_SIZE = 1200;           // tamaño final en píxeles (cuadrado)
const PHOTO_FILL = 0.78;           // la prenda ocupa el 78 % del cuadro

export type PhotoProgress = (text: string) => void;

type RemoveBackground = (
  image: Blob,
  config?: {
    publicPath?: string;
    output?: { format?: string };
    progress?: (key: string, current: number, total: number) => void;
  }
) => Promise<Blob>;

// Carga la herramienta de recorte directamente desde internet (jsDelivr) solo cuando
// se necesita. Así no hay que instalar nada con npm ni depende de cómo Next.js
// empaqueta la librería, que era lo que fallaba.
const REMOVER_VERSION = "1.7.0";
const REMOVER_URL = `https://cdn.jsdelivr.net/npm/@imgly/background-removal@${REMOVER_VERSION}/+esm`;
const REMOVER_DATA = `https://staticimgly.com/@imgly/background-removal-data/${REMOVER_VERSION}/dist/`;
let remover: Promise<RemoveBackground> | null = null;

function loadRemover(): Promise<RemoveBackground> {
  remover ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ REMOVER_URL)
    .then((mod) => mod.removeBackground as RemoveBackground)
    .catch((e) => {
      remover = null; // permite reintentar
      throw e;
    });
  return remover;
}

export async function processPhoto(file: File, removeBg = true, onProgress?: PhotoProgress): Promise<Blob> {
  if (!removeBg) return toSquare(file);
  try {
    const removeBackground = await loadRemover();
    const cut = await removeBackground(file, {
      publicPath: REMOVER_DATA,
      output: { format: "image/png" },
      progress: (key, current, total) => {
        if (onProgress && key.startsWith("fetch") && total > 0) {
          onProgress(`Preparando el recorte de fondo… ${Math.round((current / total) * 100)} %`);
        }
      },
    });
    return await composeOnBackground(cut);
  } catch (e) {
    console.error("No se pudo quitar el fondo:", e);
    const detail = (e as { message?: string })?.message ?? String(e);
    // Se avisa en pantalla en vez de subir la foto sin recortar en silencio
    throw new Error(
      `No se pudo quitar el fondo (${detail}). Desmarca "Quitar fondo" para subirla sin recorte, o mándale este mensaje a quien te ayuda con la página.`
    );
  }
}

async function composeOnBackground(cut: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(cut);

  // 1. Encontrar el borde real de la prenda (píxeles no transparentes)
  const probe = document.createElement("canvas");
  probe.width = bmp.width;
  probe.height = bmp.height;
  const pctx = probe.getContext("2d", { willReadFrequently: true })!;
  pctx.drawImage(bmp, 0, 0);
  const { data, width, height } = pctx.getImageData(0, 0, bmp.width, bmp.height);
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (data[(y * width + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error("No se encontró la prenda en la foto.");
  const w = maxX - minX + 2;
  const h = maxY - minY + 2;

  // 2. Fondo uniforme y prenda centrada con sombra suave
  const S = PHOTO_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = PHOTO_BG;
  ctx.fillRect(0, 0, S, S);

  const scale = Math.min((S * PHOTO_FILL) / w, (S * PHOTO_FILL) / h);
  const dw = w * scale;
  const dh = h * scale;
  const dx = (S - dw) / 2;
  const dy = (S - dh) / 2 - S * 0.015;

  ctx.shadowColor = "rgba(0, 0, 0, 0.18)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 18;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, minX, minY, w, h, dx, dy, dw, dh);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo procesar la foto."))), "image/webp", 0.88)
  );
}

// Sube la foto tal cual: sin recortar, comprimir ni quitar el fondo
export async function uploadPhoto(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from("products").upload(path, file, { contentType: file.type || undefined, cacheControl: "31536000" });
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
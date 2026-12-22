import { cacheLife } from "next/cache";
import { supabase } from "@/lib/supabase";

export async function getData() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 300 });

  // Columnas explícitas: así nunca se expone el costo de compra al público
  const [cats, prods, sold] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase
      .from("products")
      .select(
        "id, name, description, category_id, subcategory, gender, price, image_url, created_at, coming_soon, expected_sizes, is_new, variants(id, size, stock), product_images(url, position)"
      )
      .order("created_at", { ascending: false }),
    // Vista pública con solo el producto y la fecha de su última venta (sin precios ni costos)
    supabase.from("product_last_sale").select("product_id, last_sold_at"),
  ]);

  if (cats.error) console.error("ERROR categorías:", cats.error.message);
  if (prods.error) console.error("ERROR productos:", prods.error.message);

  // Si la vista todavía no existe en Supabase, se ordena por fecha de publicación
  if (sold.error) console.warn("Sin fechas de venta (falta la vista product_last_sale):", sold.error.message);
  const lastSold: Record<string, string> = {};
  for (const r of sold.data ?? []) if (r.product_id && r.last_sold_at) lastSold[r.product_id] = r.last_sold_at;

  return { categories: cats.data ?? [], products: prods.data ?? [], lastSold };
}
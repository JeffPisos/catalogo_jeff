import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { supabase } from "@/lib/supabase";
import Catalog from "@/components/Catalog";

async function getData() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 300 });

  const [cats, prods] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase
      .from("products")
      .select("*, variants(id, size, stock)")
      .order("created_at", { ascending: false }),
  ]);

  if (cats.error) console.error("ERROR categorías:", cats.error.message);
  if (prods.error) console.error("ERROR productos:", prods.error.message);

  return { categories: cats.data ?? [], products: prods.data ?? [] };
}

async function CatalogData() {
  const { categories, products } = await getData();
  return <Catalog categories={categories} products={products} />;
}

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-10">
      <h1 className="text-5xl font-black tracking-tight sm:text-7xl">
        Nombre de tu tienda
      </h1>
      <p className="mt-3 max-w-md text-lg text-neutral-600">
        Elige tu talla y pídela directo por WhatsApp.
      </p>
      <Suspense fallback={<p className="mt-10 text-neutral-600">Cargando catálogo…</p>}>
        <CatalogData />
      </Suspense>
    </main>
  );
}
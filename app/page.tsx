import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { supabase } from "@/lib/supabase";
import Catalog from "@/components/Catalog";
import Art from "@/components/Art";
import Image from "next/image";
import gancho from "./6759127.png";

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;

async function getData() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 300 });

  // Columnas explícitas: así nunca se expone el costo de compra al público
  const [cats, prods, sold] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase
      .from("products")
      .select(
        "id, name, description, category_id, subcategory, gender, price, image_url, created_at, variants(id, size, stock)"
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

async function CatalogData() {
  const { categories, products, lastSold } = await getData();
  return <Catalog categories={categories} products={products} lastSold={lastSold} />;
}

const sticker =
  "display border-2 border-[#111] bg-[#c6ff1a] text-[#111] shadow-[5px_5px_0_#111] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_#111]";

const TICKER = [
  "Nuevo drop cada semana",
  "Piezas únicas · 1 de 1",
  "Pide por WhatsApp",
  "Tenis, ropa deportiva y streetwear",
  "Envíos a todo el país",
];

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-40 h-14 border-b-[3px] border-[#c6ff1a] bg-[#111110]">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-5">
          <span className="display -rotate-2 bg-[#c6ff1a] px-2 text-2xl text-[#111]">perzho</span>
          <a
            href={`https://wa.me/${WHATSAPP}`}
            target="_blank"
            rel="noopener noreferrer"
            className="display border-2 border-[#c6ff1a] px-4 py-1.5 text-sm text-[#c6ff1a] transition-colors hover:bg-[#c6ff1a] hover:text-[#111]"
          >
            Escríbenos
          </a>
        </div>
      </header>

      

      <main>
        <section className="relative overflow-hidden px-5 pb-16 pt-12 sm:pt-20">
                    <div
            aria-hidden
            className="display outline-word pointer-events-none absolute -bottom-[0.1em] right-[2%] select-none text-left text-[clamp(3rem,10vw,9rem)] leading-[0.85]"
          >
            LO
            <br />
            MÁS CHIMBA
          </div>
                    <div aria-hidden className="sway absolute right-[6%] top-[10%] hidden w-[26%] max-w-sm lg:block">
            <Image
              src={gancho}
              alt=""
              priority
              className="h-auto w-full mix-blend-multiply drop-shadow-[8px_8px_0_rgba(17,17,16,0.15)]"
            />
          </div>

          <div className="relative mx-auto max-w-6xl">
            <h1 className="display rise text-[clamp(3rem,10vw,7rem)] leading-[0.85] tracking-tight">
              Inventario
              <br />
              <mark className="mt-2 inline-block -rotate-2 bg-[#c6ff1a] px-[0.15em] text-[#111] shadow-[6px_6px_0_#111]">
                perzho
              </mark>
            </h1>

            <div className="rise mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-bold uppercase tracking-[0.08em]" style={{ animationDelay: "300ms" }}>
              <span>Tenis</span>
              <span className="text-[#ff4d1a]">◆</span>
              <span>Ropa deportiva</span>
              <span className="text-[#ff4d1a]">◆</span>
              <span>Streetwear</span>
            </div>
            
            <a
              href="#catalogo"
              className={`${sticker} rise mt-8 inline-block px-8 py-4 text-lg`}
              style={{ animationDelay: "600ms" }}
            >
              Best sellers
            </a>
          </div>
        </section>

        <div id="catalogo" className="scroll-mt-14">
          <Suspense
            fallback={
              <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 pt-10 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="aspect-[4/5] animate-pulse border-2 border-[#111]/20 bg-[#f4f1ea]/60" />
                ))}
              </div>
            }
          >
            <CatalogData />
          </Suspense>
        </div>
      </main>

      <footer className="border-t-[3px] border-[#111] bg-[#111110] px-5 pb-12 pt-14 text-center text-[#f4f1ea]">
        <div className="mx-auto max-w-3xl">
          <p className="display text-4xl leading-tight sm:text-6xl">
            ¿No ves tu <span className="bg-[#c6ff1a] px-2 text-[#111]">talla</span>?
          </p>
          <p className="mx-auto mt-5 max-w-md text-base text-[#f4f1ea]/75">
            Escríbenos y lo llevaremos a tus manos.
          </p>
          <a
            href={`https://wa.me/${WHATSAPP}`}
            target="_blank"
            rel="noopener noreferrer"
            className="display mt-8 inline-block border-2 border-[#c6ff1a] bg-[#c6ff1a] px-8 py-4 text-lg text-[#111] shadow-[5px_5px_0_#f4f1ea] transition-all hover:-translate-y-0.5"
          >
            Escribir por WhatsApp
          </a>
          <div className="mt-14 flex items-center justify-between border-t-2 border-dashed border-[#f4f1ea]/25 pt-6 text-xs uppercase tracking-[0.1em] text-[#f4f1ea]/60">
            <span>© perzho</span>
            <span>Reventa · piezas únicas</span>
          </div>
        </div>
      </footer>
    </>
  );
}
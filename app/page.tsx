import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { supabase } from "@/lib/supabase";
import Catalog from "@/components/Catalog";
import Art from "@/components/Art";

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;

async function getData() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 300 });

  // Columnas explícitas: así nunca se expone el costo de compra al público
  const [cats, prods] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase
      .from("products")
      .select(
        "id, name, description, category_id, subcategory, gender, price, image_url, created_at, variants(id, size, stock)"
      )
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

const sticker =
  "stencil -rotate-2 border-[3px] border-[#111] bg-[#ffd23f] text-[#111] shadow-[5px_5px_0_#111] transition-all duration-200 hover:-translate-y-0.5 hover:rotate-0 hover:shadow-[7px_7px_0_#111]";

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-40 h-14 border-b border-white/10 bg-[#26262a]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-5">
          <span className="spray -rotate-2 text-2xl text-[#ff3ea5] [text-shadow:0_0_14px_#ff3ea588]">perzho</span>
          <a
            href={`https://wa.me/${WHATSAPP}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${sticker} px-4 py-1.5 text-sm`}
          >
            Escríbenos
          </a>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden px-5 pb-20 pt-12 sm:pt-16">
          <div
            aria-hidden
            className="absolute -right-[10%] top-[2%] h-[70vw] max-h-[640px] w-[70vw] max-w-[640px] rounded-full bg-[radial-gradient(circle,#19e0c866,transparent_68%)]"
          />
          <div aria-hidden className="float absolute right-[3%] top-[22%] hidden w-[36%] max-w-md lg:block">
            <Art kind="shoe" a="#ffffff" b="#ffd23f" c="#ff3ea5" className="w-full drop-shadow-[0_18px_14px_rgba(0,0,0,0.5)]" />
          </div>

          <div className="relative mx-auto max-w-6xl">
            <div className="relative inline-block -rotate-3">
              <h1 className="spray spray-in text-[clamp(4.5rem,21vw,13rem)] leading-[1.15] text-[#ff3ea5] [text-shadow:0_0_26px_#ff3ea5aa]">
                perzho
              </h1>
              <span aria-hidden className="drip absolute left-[11%] top-[84%] h-14 w-2.5 rounded-full bg-gradient-to-b from-[#ff3ea5] to-transparent" style={{ animationDelay: "1.1s" }} />
              <span aria-hidden className="drip absolute left-[43%] top-[88%] h-24 w-2 rounded-full bg-gradient-to-b from-[#ff3ea5] to-transparent" style={{ animationDelay: "1.4s" }} />
              <span aria-hidden className="drip absolute left-[72%] top-[82%] h-10 w-2.5 rounded-full bg-gradient-to-b from-[#ff3ea5] to-transparent" style={{ animationDelay: "1.7s" }} />
            </div>

            <p className="stencil rise mt-10 text-xl tracking-widest sm:text-3xl" style={{ animationDelay: "600ms" }}>
              TENIS, ROPA DEPORTIVA Y STREETWEAR
            </p>
            <p className="rise mt-4 max-w-md text-lg text-white/75" style={{ animationDelay: "750ms" }}>
              Una sola pieza de cada una. Si te gusta, pídela antes de que se vaya.
            </p>
            <a
              href="#catalogo"
              className={`${sticker} rise mt-8 inline-block px-8 py-4 text-lg`}
              style={{ animationDelay: "900ms" }}
            >
              Ver las piezas
            </a>
          </div>
        </section>

        <div id="catalogo" className="scroll-mt-14">
          <Suspense
            fallback={
              <div className="mx-auto grid max-w-6xl grid-cols-2 gap-5 px-5 pt-10 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="aspect-square animate-pulse rounded-xl bg-white/[0.06]" />
                ))}
              </div>
            }
          >
            <CatalogData />
          </Suspense>
        </div>
      </main>

      <footer className="px-5 pb-12 pt-6 text-center">
        <div className="mx-auto max-w-3xl border-t-2 border-dashed border-white/25 pt-14">
          <p className="stencil text-4xl leading-tight sm:text-6xl">¿NO VES TU TALLA?</p>
          <p className="mx-auto mt-4 max-w-md text-lg text-white/75">
            Escríbenos y la buscamos. Casi todo llega en una sola pieza.
          </p>
          <a
            href={`https://wa.me/${WHATSAPP}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${sticker} mt-8 inline-block px-8 py-4 text-lg`}
          >
            Escribir por WhatsApp
          </a>
          <p className="spray mt-14 -rotate-3 text-3xl text-[#ff3ea5]/70">perzho</p>
        </div>
      </footer>
    </>
  );
}
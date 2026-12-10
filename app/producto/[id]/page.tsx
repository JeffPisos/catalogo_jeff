import { Suspense } from "react";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Art, { kindOf } from "@/components/Art";
import ProductGallery from "@/components/ProductGallery";
import ProductBuy from "@/components/ProductBuy";

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";

type Product = {
  id: string;
  name: string;
  description: string | null;
  subcategory: string | null;
  gender: "hombre" | "mujer" | "unisex" | null;
  price: number;
  image_url: string | null;
  variants: { id: string; size: string; stock: number }[];
  product_images: { url: string; position: number }[] | null;
  category_id: number | null;
  category_name: string | null;
};

async function getProduct(id: string): Promise<Product | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 300 });

  // Columnas explícitas: así nunca se expone el costo de compra al público
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, description, subcategory, gender, price, image_url, variants(id, size, stock), product_images(url, position), category_id"
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("ERROR producto:", error.message);
    return null;
  }
  if (!data) return null;

  // Nombre de la categoría (consulta aparte para no depender de la relación entre tablas)
  let category_name: string | null = null;
  if (data.category_id !== null) {
    const cat = await supabase.from("categories").select("name").eq("id", data.category_id).maybeSingle();
    category_name = cat.data?.name ?? null;
  }
  return { ...(data as unknown as Omit<Product, "category_name">), category_name };
}

export default function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <header className="sticky top-0 z-40 h-14 border-b-[3px] border-[#c6ff1a] bg-[#111110]">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-5">
          <Link href="/" className="display -rotate-2 bg-[#c6ff1a] px-2 text-2xl text-[#111]">
            perzho
          </Link>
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

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-8">
        <Link
          href="/#catalogo"
          className="inline-block text-xs font-bold uppercase tracking-[0.1em] text-[#111]/70 hover:text-[#111] hover:underline"
        >
          ← Volver al catálogo
        </Link>

        <Suspense
          fallback={
            <div className="mt-6 grid gap-10 md:grid-cols-2">
              <div className="aspect-square animate-pulse border-2 border-[#111]/20 bg-[#f4f1ea]/60" />
              <div className="space-y-4">
                <div className="h-10 w-3/4 animate-pulse bg-[#111]/10" />
                <div className="h-6 w-1/3 animate-pulse bg-[#111]/10" />
              </div>
            </div>
          }
        >
          <ProductDetail params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) return notFound();

  // Foto principal primero y luego las demás en su orden
  const extras = [...(product.product_images ?? [])].sort((a, b) => a.position - b.position).map((p) => p.url);
  const images = [...(product.image_url ? [product.image_url] : []), ...extras];
  const kind = kindOf(`${product.subcategory ?? ""} ${product.name}`);
  const code = product.id.replace(/-/g, "").slice(0, 6).toUpperCase();

  const gender =
    product.gender === "hombre" ? "Hombre" : product.gender === "mujer" ? "Mujer" : product.gender === "unisex" ? "Unisex" : null;
  const details = [product.category_name, product.subcategory, gender].filter(Boolean) as string[];

  return (
    <div className="mt-6 grid items-start gap-10 md:grid-cols-2 md:gap-14">
      <ProductGallery
        images={images}
        name={product.name}
        fallback={
          <div className="absolute inset-0 grid place-items-center p-[16%]">
            <Art
              kind={kind}
              a="#f4f1ea"
              b="#c6ff1a"
              c="#111111"
              className={`w-full drop-shadow-[6px_6px_0_#111] ${kind === "shoe" ? "-rotate-12" : ""}`}
            />
          </div>
        }
      />

      <div className="border-2 border-[#111] bg-[#f4f1ea] p-5 shadow-[6px_6px_0_#111] sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <span className="tape -rotate-2 px-3 py-1 text-[0.7rem] font-bold tracking-[0.1em]">#{code}</span>
          <span aria-hidden className="barcode" />
        </div>

        <h1 className="display mt-5 text-3xl leading-[1.02] sm:text-5xl">{product.name}</h1>

        {details.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {details.map((d) => (
              <span
                key={d}
                className="rounded-full border-2 border-[#111] px-3 py-1 text-[0.7rem] font-bold uppercase tracking-[0.06em]"
              >
                {d}
              </span>
            ))}
          </div>
        )}

        {product.description && (
          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-[#111]/75">{product.description}</p>
        )}

        <div className="mt-6 border-t-2 border-dashed border-[#111]" />

        <ProductBuy
          id={product.id}
          name={product.name}
          price={product.price}
          variants={product.variants}
          whatsapp={WHATSAPP}
        />
      </div>
    </div>
  );
}
"use client";

import { useMemo, useState } from "react";

type Category = { id: number; name: string };
type Variant = { id: string; size: string; stock: number };
type Product = {
  id: string;
  name: string;
  description: string | null;
  category_id: number | null;
  subcategory: string | null;
  gender: "hombre" | "mujer" | "unisex" | null;
  price: number;
  image_url: string | null;
  variants: Variant[];
};

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
function sizeRank(size: string) {
  const i = SIZE_ORDER.indexOf(size.toUpperCase());
  if (i >= 0) return i;
  const n = parseFloat(size);
  return isNaN(n) ? 1000 : 100 + n;
}

const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

function chip(active: boolean) {
  return `rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
    active
      ? "border-[#14171a] bg-[#14171a] text-white"
      : "border-neutral-400 bg-transparent text-neutral-700 hover:border-[#14171a]"
  }`;
}

export default function Catalog({
  categories,
  products,
}: {
  categories: Category[];
  products: Product[];
}) {
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [gender, setGender] = useState<"todos" | "hombre" | "mujer">("todos");
  const [sub, setSub] = useState<string | null>(null);

  const subcategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (categoryId !== null && p.category_id !== categoryId) return;
      if (p.subcategory) set.add(p.subcategory);
    });
    return Array.from(set).sort();
  }, [products, categoryId]);

  const filtered = products.filter((p) => {
    if (categoryId !== null && p.category_id !== categoryId) return false;
    if (gender !== "todos" && p.gender !== gender && p.gender !== "unisex") return false;
    if (sub && p.subcategory !== sub) return false;
    return true;
  });

  return (
    <section className="mt-10">
      <div className="flex flex-wrap gap-2">
        <button
          className={chip(categoryId === null)}
          onClick={() => {
            setCategoryId(null);
            setSub(null);
          }}
        >
          Todo
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            className={chip(categoryId === c.id)}
            onClick={() => {
              setCategoryId(c.id);
              setSub(null);
            }}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {(["todos", "hombre", "mujer"] as const).map((g) => (
          <button key={g} className={chip(gender === g)} onClick={() => setGender(g)}>
            {g === "todos" ? "Hombre y mujer" : g === "hombre" ? "Hombre" : "Mujer"}
          </button>
        ))}
      </div>

      {subcategories.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={chip(sub === null)} onClick={() => setSub(null)}>
            Todos los tipos
          </button>
          {subcategories.map((s) => (
            <button key={s} className={chip(sub === s)} onClick={() => setSub(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="mt-16 text-lg text-neutral-600">
          No hay productos con estos filtros. Prueba con otra categoría.
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </section>
  );
}

function ProductCard({ product }: { product: Product }) {
  const [selected, setSelected] = useState<string | null>(null);

  const variants = [...product.variants].sort((a, b) => sizeRank(a.size) - sizeRank(b.size));
  const needsSize = !(variants.length === 1 && variants[0].size === "Única");
  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
  const soldOut = totalStock === 0;
  const canOrder = !soldOut && (!needsSize || selected !== null);

  const message =
    `Hola, quiero pedir:\n${product.name}` +
    (needsSize && selected ? `\nTalla: ${selected}` : "") +
    `\nPrecio: ${cop.format(product.price)}`;
  const href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;

  return (
    <article className="flex flex-col">
      <div className="aspect-[4/5] overflow-hidden bg-neutral-300">
        {product.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url}
            alt={product.name}
            className={`h-full w-full object-cover ${soldOut ? "opacity-50" : ""}`}
            loading="lazy"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-neutral-500">
            Sin foto
          </div>
        )}
      </div>

      <h2 className="mt-3 font-bold leading-tight">{product.name}</h2>
      <p className="text-neutral-600">{cop.format(product.price)}</p>

      {needsSize && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {variants.map((v) => {
            const out = v.stock <= 0;
            const active = selected === v.size;
            return (
              <button
                key={v.id}
                disabled={out}
                onClick={() => setSelected(v.size)}
                aria-pressed={active}
                className={`min-w-9 border px-2 py-1 text-sm font-semibold transition ${
                  out
                    ? "cursor-not-allowed border-neutral-300 text-neutral-400 line-through"
                    : active
                    ? "border-[#14171a] bg-[#14171a] text-white"
                    : "border-neutral-400 hover:border-[#14171a]"
                }`}
              >
                {v.size}
              </button>
            );
          })}
        </div>
      )}

      {soldOut ? (
        <p className="mt-3 text-sm font-semibold text-neutral-500">Agotado</p>
      ) : (
        <a
          href={canOrder ? href : undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!canOrder}
          className={`mt-3 block py-2.5 text-center text-sm font-bold text-white transition ${
            canOrder ? "bg-[#1f7a4d] hover:bg-[#186340]" : "cursor-not-allowed bg-neutral-400"
          }`}
        >
          {canOrder ? "Pedir por WhatsApp" : "Elige una talla"}
        </a>
      )}
    </article>
  );
}
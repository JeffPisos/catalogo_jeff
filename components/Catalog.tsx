"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Art, { kindOf } from "@/components/Art";
import Link from "next/link";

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
  created_at: string;
  variants: Variant[];
};

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;

type Tone = { glow: string; a: string; b: string; c: string };
const TONES = {
  zapatos: { glow: "#19e0c8", a: "#ffffff", b: "#ffd23f", c: "#ff3ea5" },
  accesorios: { glow: "#ffd23f", a: "#ffd23f", b: "#ff3ea5", c: "#ffffff" },
  camisas: { glow: "#ff3ea5", a: "#ffffff", b: "#ff3ea5", c: "#19e0c8" },
  hoodies: { glow: "#ff7a2e", a: "#ff3ea5", b: "#111111", c: "#ffffff" },
  pants: { glow: "#7ee8b8", a: "#19e0c8", b: "#111111", c: "#ffd23f" },
} satisfies Record<string, Tone>;
const FALLBACK: Tone[] = Object.values(TONES);

function toneFor(name: string, i: number): Tone {
  const n = name.toLowerCase();
  if (n.includes("zapato")) return TONES.zapatos;
  if (n.includes("accesorio")) return TONES.accesorios;
  if (n.includes("camisa")) return TONES.camisas;
  if (n.includes("hoodie")) return TONES.hoodies;
  if (n.includes("pants")) return TONES.pants;
  return FALLBACK[i % FALLBACK.length];
}

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
function sizeRank(size: string) {
  const i = SIZE_ORDER.indexOf(size.toUpperCase());
  if (i >= 0) return i;
  const n = parseFloat(size);
  return isNaN(n) ? 1000 : 100 + n;
}

const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

const GENDERS = [
  { value: "todos", label: "Todos" },
  { value: "hombre", label: "Hombre" },
  { value: "mujer", label: "Mujer" },
] as const;

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`stencil shrink-0 border-2 px-4 py-2 text-sm tracking-wider transition-all duration-200 ${
        active
          ? "-rotate-2 border-[#111] bg-[#ffd23f] text-[#111] shadow-[3px_3px_0_#111]"
          : "border-white/30 text-white/80 hover:border-white hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function Line({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`stencil shrink-0 border-b-[3px] pb-0.5 text-sm tracking-wider transition-colors duration-200 ${
        active ? "border-[#19e0c8] text-white" : "border-transparent text-white/50 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8) return;
      setHidden(y > last && y > 500);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return hidden;
}

export default function Catalog({ categories, products }: { categories: Category[]; products: Product[] }) {
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [gender, setGender] = useState<"todos" | "hombre" | "mujer">("todos");
  const [sub, setSub] = useState<string | null>(null);
  const hidden = useHideOnScroll();

  const toneById = useMemo(() => new Map(categories.map((c, i) => [c.id, toneFor(c.name, i)])), [categories]);

  // Zapatos primero: es el producto principal
  const ordered = useMemo(() => {
    const shoes = (c: Category) => (c.name.toLowerCase().includes("zapato") ? 1 : 0);
    return [...categories].sort((a, b) => shoes(b) - shoes(a));
  }, [categories]);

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

  function reset() {
    setCategoryId(null);
    setGender("todos");
    setSub(null);
  }

  return (
    <>
      <div
        className="sticky top-14 z-30 border-b border-white/10 bg-[#26262a]/90 backdrop-blur-xl transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ transform: hidden ? "translateY(calc(-100% - 3.5rem))" : "none" }}
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-3">
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto py-1">
            <Pill active={categoryId === null} onClick={() => { setCategoryId(null); setSub(null); }}>Todo</Pill>
            {ordered.map((c) => (
              <Pill key={c.id} active={categoryId === c.id} onClick={() => { setCategoryId(c.id); setSub(null); }}>
                {c.name}
              </Pill>
            ))}
          </div>
          <div className="no-scrollbar flex items-center gap-5 overflow-x-auto">
            {GENDERS.map((g) => (
              <Line key={g.value} active={gender === g.value} onClick={() => setGender(g.value)}>
                {g.label}
              </Line>
            ))}
            {subcategories.length > 1 && (
              <div key={`subs-${categoryId}`} className="fade-in flex shrink-0 items-center gap-5">
                <span aria-hidden className="h-4 w-px bg-white/30" />
                <Line active={sub === null} onClick={() => setSub(null)}>Todos los tipos</Line>
                {subcategories.map((s) => (
                  <Line key={s} active={sub === s} onClick={() => setSub(s)}>{s}</Line>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="mx-auto max-w-6xl px-5 pb-20 pt-10">
        <div className="flex items-baseline justify-between border-b-2 border-dashed border-white/25 pb-3">
          <h2 className="stencil text-3xl sm:text-4xl">LAS PIEZAS</h2>
          <p className="text-sm font-bold text-white/60">
            {filtered.length} {filtered.length === 1 ? "pieza" : "piezas"}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="fade-in py-20 text-center">
            <p className="stencil text-3xl sm:text-4xl">ESE FILTRO SE QUEDÓ VACÍO</p>
            <p className="mt-3 text-white/70">Lo que había con esas características ya se fue.</p>
            <button
              onClick={reset}
              className="stencil mt-8 -rotate-2 border-[3px] border-[#111] bg-[#ffd23f] px-7 py-3 text-[#111] shadow-[5px_5px_0_#111]"
            >
              Ver todo el catálogo
            </button>
          </div>
        ) : (
          <div key={`${categoryId}-${gender}-${sub}`} className="mt-9 grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-3">
            {filtered.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} tone={toneById.get(p.category_id ?? -1) ?? FALLBACK[0]} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function ProductCard({ product, index, tone }: { product: Product; index: number; tone: Tone }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) { setShown(true); io.disconnect(); }
      },
      { threshold: 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    setIsNew(Date.now() - new Date(product.created_at).getTime() < 7 * 24 * 60 * 60 * 1000);
  }, [product.created_at]);

  const variants = [...product.variants].sort((a, b) => sizeRank(a.size) - sizeRank(b.size));
  const available = variants.filter((v) => v.stock > 0);
  const needsSize = !(variants.length === 1 && variants[0].size === "Única");
  const totalStock = variants.reduce((s, v) => s + v.stock, 0);
  const soldOut = totalStock === 0;
  const chosen = selected ?? (available.length === 1 ? available[0].size : null);
  const canOrder = !soldOut && (!needsSize || chosen !== null);
  const kind = kindOf(`${product.subcategory ?? ""} ${product.name}`);

  let badge: { text: string; bg: string } | null = null;
  if (soldOut) badge = { text: "Agotado", bg: "#ffffff" };
  else if (totalStock === 1) badge = { text: "Pieza única", bg: "#ffd23f" };
  else if (totalStock <= 3) badge = { text: `Quedan ${totalStock}`, bg: "#19e0c8" };
  else if (isNew) badge = { text: "Nuevo", bg: "#ff3ea5" };

  const message =
    `Hola, quiero pedir:\n${product.name}` +
    (needsSize && chosen ? `\nTalla: ${chosen}` : "") +
    `\nPrecio: ${cop.format(product.price)}`;
  const href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;
  const btn = "stencil mt-4 block w-full px-4 py-3 text-center text-base transition-all duration-200";

  return (
    <article
      ref={ref}
      className={`reveal group flex flex-col ${shown ? "in" : ""}`}
      style={{ transitionDelay: `${(index % 3) * 80}ms` }}
    >
      <div className="relative aspect-square overflow-hidden rounded-xl border-2 border-[#111] bg-[#1d1d21] shadow-[6px_6px_0_#111] transition-transform duration-300 group-hover:-translate-y-1 group-hover:-rotate-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-hover:rotate-0">
        <Link href={`/producto/${product.id}`} aria-label={`Ver ${product.name}`} className="absolute inset-0 z-10" />
        <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 42%, ${tone.glow}66, transparent 66%)` }} />
        {product.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className={`relative h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none ${soldOut ? "opacity-50" : ""}`}
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center p-[14%]">
            <Art
              kind={kind}
              a={tone.a}
              b={tone.b}
              c={tone.c}
              className={`w-full drop-shadow-[0_10px_8px_rgba(0,0,0,0.45)] transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none ${
                kind === "shoe" ? "-rotate-12" : ""
              } ${soldOut ? "opacity-50" : ""}`}
            />
          </div>
        )}
        {badge && (
          <span
            className="stencil absolute left-3 top-3 -rotate-6 border-2 border-[#111] px-2.5 py-1 text-xs text-[#111]"
            style={{ background: badge.bg }}
          >
            {badge.text}
          </span>
        )}
      </div>

      <div className="mt-4 flex items-start justify-between gap-3">
        <h3 className="stencil text-xl leading-tight sm:text-2xl">
  <Link href={`/producto/${product.id}`} className="hover:underline">{product.name}</Link>
</h3>
        <p className="stencil shrink-0 text-xl text-[#ffd23f] sm:text-2xl">{cop.format(product.price)}</p>
      </div>
      {product.description && (
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-white/60">{product.description}</p>
      )}

      {needsSize && !soldOut && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {variants.map((v) => {
            const out = v.stock <= 0;
            const active = chosen === v.size;
            return (
              <button
                key={v.id}
                disabled={out}
                onClick={() => setSelected(v.size)}
                aria-pressed={active}
                className={`stencil grid h-10 min-w-10 place-items-center border-2 px-2 text-sm transition-all duration-150 ${
                  out
                    ? "cursor-not-allowed border-white/15 text-white/25 line-through"
                    : active
                    ? "-rotate-3 scale-110 border-[#111] bg-[#19e0c8] text-[#111] shadow-[2px_2px_0_#111]"
                    : "border-white/40 hover:border-white"
                }`}
              >
                {v.size}
              </button>
            );
          })}
        </div>
      )}

      {soldOut ? (
        <span className={`${btn} cursor-not-allowed border-2 border-white/20 text-white/35`}>Agotado</span>
      ) : canOrder ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={`${btn} -rotate-1 border-[3px] border-[#111] bg-[#ffd23f] text-[#111] shadow-[4px_4px_0_#111] hover:-translate-y-0.5 hover:rotate-0 hover:shadow-[6px_6px_0_#111]`}
        >
          Pedir por WhatsApp
        </a>
      ) : (
        <span className={`${btn} cursor-not-allowed border-2 border-white/20 text-white/40`}>Elige una talla</span>
      )}
    </article>
  );
}
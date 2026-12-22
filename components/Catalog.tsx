"use client";

import { useShowPrices } from "@/lib/precios";
import GuiaTallas from "@/components/GuiaTallas";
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
  coming_soon: boolean;
  expected_sizes: string[] | null;
  is_new: boolean | null;
};

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;

type Tone = { glow: string; a: string; b: string; c: string };
// glow = color de fondo de la foto; a, b, c = colores del dibujo cuando no hay foto
const TONES = {
  zapatos: { glow: "#2a3cff", a: "#f4f1ea", b: "#60BCBE", c: "#111111" },
  accesorios: { glow: "#60BCBE", a: "#f4f1ea", b: "#ff4d1a", c: "#111111" },
  camisas: { glow: "#ff4d1a", a: "#f4f1ea", b: "#2a3cff", c: "#60BCBE" },
  hoodies: { glow: "#111110", a: "#60BCBE", b: "#f4f1ea", c: "#ff4d1a" },
  pants: { glow: "#b9b5ac", a: "#2a3cff", b: "#111111", c: "#60BCBE" },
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

// Formato fijo de pesos ($320.000). No se usa Intl.NumberFormat porque el servidor
// y el navegador pueden escribirlo distinto y eso causa errores de hidratación.
const cop = {
  format: (n: number) => "$" + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "."),
};

const GENDERS = [
  { value: "todos", label: "Todos" },
  { value: "hombre", label: "Hombre" },
  { value: "mujer", label: "Mujer" },
] as const;

const CONDITIONS = [
  { value: "todos", label: "Todos" },
  { value: "nuevos", label: "Nuevos" },
  { value: "usados", label: "Usados" },
] as const;

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`display shrink-0 px-3 py-0.5 text-base transition-transform duration-200 ${
        active ? "-rotate-3 bg-[#60BCBE] text-[#111110] shadow-[3px_3px_0_#fff]" : "text-white hover:-rotate-2 hover:text-[#60BCBE]"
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

export default function Catalog({
  categories,
  products,
  lastSold = {},
}: {
  categories: Category[];
  products: Product[];
  lastSold?: Record<string, string>;
}) {
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [gender, setGender] = useState<"todos" | "hombre" | "mujer">("todos");
  const [condition, setCondition] = useState<"todos" | "nuevos" | "usados">("todos");
  const [vista, setVista] = useState<"disponibles" | "llegar" | "vendidos">("disponibles");
  const hidden = useHideOnScroll();

  const toneById = useMemo(() => new Map(categories.map((c, i) => [c.id, toneFor(c.name, i)])), [categories]);

  // Zapatos primero: es el producto principal
  const ordered = useMemo(() => {
    const shoes = (c: Category) => (c.name.toLowerCase().includes("zapato") ? 1 : 0);
    return [...categories].sort((a, b) => shoes(b) - shoes(a));
  }, [categories]);

  const filtered = products.filter((p) => {
    if (categoryId !== null && p.category_id !== categoryId) return false;
    if (gender !== "todos" && p.gender !== gender && p.gender !== "unisex") return false;
    // Los productos sin estado marcado solo salen en "Todos"
    if (condition !== "todos" && p.is_new !== (condition === "nuevos")) return false;
    return true;
  });

  // Disponibles arriba (como venían: lo más nuevo primero).
  // Vendidos abajo, del vendido más recientemente al más antiguo.
  const isSoldOut = (p: Product) => (p.variants ?? []).reduce((n, v) => n + v.stock, 0) === 0;
  const coming = vista === "llegar" ? filtered.filter((p) => p.coming_soon) : [];
  const regular = filtered.filter((p) => !p.coming_soon);
  const available = vista !== "disponibles" ? [] : regular.filter((p) => !isSoldOut(p));
  const soldDate = (p: Product) => new Date(lastSold[p.id] ?? p.created_at).getTime();
  const sold = (vista === "vendidos" ? regular.filter(isSoldOut) : []).sort((a, b) => soldDate(b) - soldDate(a));

  function reset() {
    setCategoryId(null);
    setGender("todos");
    setCondition("todos");
    setVista("disponibles");
  }

  return (
    <>
      <div
        className="sticky top-14 z-30 border-b-[3px] border-[#60BCBE] bg-[#111110] transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ transform: hidden ? "translateY(calc(-100% - 3.5rem))" : "none" }}
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-3">
          <div className="no-scrollbar flex gap-7 overflow-x-auto px-1 py-1.5 sm:justify-between">
            <Pill active={categoryId === null} onClick={() => setCategoryId(null)}>Todo</Pill>
            {ordered.map((c) => (
              <Pill key={c.id} active={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
                {c.name}
              </Pill>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-dashed border-white/20 pt-2 text-base">
            {[
              { nombre: "Mostrar", valor: vista, cambiar: (v: string) => setVista(v as typeof vista),
                opciones: [["disponibles", "Disponibles"], ["llegar", "Por llegar"], ["vendidos", "Vendidos"]] },
              { nombre: "Género", valor: gender, cambiar: (v: string) => setGender(v as typeof gender),
                opciones: [["todos", "Todo género"], ["hombre", "Hombre"], ["mujer", "Mujer"]] },
              { nombre: "Estado", valor: condition, cambiar: (v: string) => setCondition(v as typeof condition),
                opciones: [["todos", "Cualquier estado"], ["nuevos", "Nuevo"], ["usados", "Usado"]] },
            ].map((l) => (
              <span key={l.nombre} className="flex items-center gap-2">
                <select
                  style={{ fontFamily: "var(--font-display), 'Arial Black', Impact, sans-serif" }}
                  aria-label={l.nombre}
                  value={l.valor}
                  onChange={(e) => l.cambiar(e.target.value)}
                  className="cursor-pointer min-w-48 text-center border-b-2 border-[#60BCBE] bg-[#111110] py-1 pl-1 pr-6 text-white transition-colors hover:text-[#60BCBE]"
                >
                  {l.opciones.map(([value, label]) => (
                    <option key={value} value={value}>{label.toUpperCase()}</option>
                  ))}
                </select>
              </span>
            ))}
          </div>
           
        </div>
      </div>

      <section className="mx-auto max-w-6xl px-5 pb-20 pt-10">
        

        {available.length + coming.length + sold.length === 0 ? (
          <div className="fade-in py-20 text-center">
            <p className="display text-3xl sm:text-4xl">Ese filtro se quedó vacío</p>
            <p className="mt-3 text-[#111]/70">Lo que había con esas características ya se fue.</p>
            <button
              onClick={reset}
              className="display mt-8 border-2 border-[#111] bg-[#60BCBE] px-7 py-3 text-[#111] shadow-[5px_5px_0_#111] transition-all hover:-translate-y-0.5"
            >
              Ver todo el catálogo
            </button>
          </div>
        ) : (
          <div key={`${categoryId}-${gender}-${condition}-${vista}`}>
            {available.length > 0 && (
              <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-7 sm:gap-y-12 lg:grid-cols-3">
                {available.map((p, i) => (
                  <ProductCard key={p.id} product={p} index={i} tone={toneById.get(p.category_id ?? -1) ?? FALLBACK[0]} />
                ))}
              </div>
            )}
            {coming.length > 0 && (
              <>
                <div className="mt-20 border-b-2 border-dashed border-[#111] pb-3">
                  <h2 className="display text-2xl sm:text-3xl">Por llegar</h2>
                  <p className="mt-1 text-xs font-bold uppercase tracking-[0.08em] text-[#111]/60">
                    Pide que te avisen cuando lleguen
                  </p>
                </div>
                <div className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-6 pt-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
                  {coming.map((p) => (
                    <ComingCard key={p.id} product={p} tone={toneById.get(p.category_id ?? -1) ?? FALLBACK[0]} />
                  ))}
                </div>
              </>
            )}
            {sold.length > 0 && (
              <>
                <div className="mt-20 flex items-baseline justify-between border-b-2 border-dashed border-[#111] pb-3">
                  <h2 className="display text-2xl sm:text-3xl">Ya vendidos</h2>
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#111]/60">
                    Del más reciente al más antiguo
                  </p>
                </div>
                <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 opacity-80 sm:gap-x-7 sm:gap-y-12 lg:grid-cols-3">
                  {sold.map((p, i) => (
                    <ProductCard key={p.id} product={p} index={i} tone={toneById.get(p.category_id ?? -1) ?? FALLBACK[0]} />
                  ))}
                </div>
              </>
            )}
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
  const showPrices = useShowPrices();
  const esZapato = variants.some((v) => !isNaN(parseFloat(v.size)));

  let badge: { text: string; bg: string } | null = null;
  if (soldOut) badge = null; // el sello "Agotado" ya lo indica
  else if (isNew) badge = { text: "Recién llegado", bg: "#60BCBE" };

  const message =
    `Hola, quiero pedir:\n${product.name}` +
    (needsSize && chosen ? `\nTalla: ${chosen}` : "") +
    (showPrices ? `\nPrecio: ${cop.format(product.price)}` : "");
  const href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;

  // Agotado: preguntar si hay otras tallas o si llega en próximos pedidos
  const item = kind === "shoe" ? "este par agotado" : "esta prenda agotada";
  const askMessage =
    `Hola, vi ${item} en la tienda:\n${product.name}` +
    `\n¿Hay en otras tallas o llega en próximos pedidos?`;
  const askHref = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(askMessage)}`;
  const btn = "mt-4 block w-full border-2 px-4 py-3 text-center text-xs font-bold uppercase tracking-[0.12em] transition-colors duration-150";

  return (
    <article
      ref={ref}
      className={`reveal ${shown ? "in" : ""}`}
      style={{ transitionDelay: `${(index % 3) * 80}ms` }}
    >
      <div className="tag flex h-full flex-col p-2.5 sm:p-3.5">
        <div
          className="halftone group relative aspect-square overflow-hidden border-2 border-[#111]"
          style={{ background: product.image_url ? "#fff" : tone.glow }}
        >
          <Link href={`/producto/${product.id}`} aria-label={`Ver ${product.name}`} className="absolute inset-0 z-10" />
          {product.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.image_url}
              alt={product.name}
              loading="lazy"
              className={`relative h-full w-full object-contain transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none ${soldOut ? "grayscale" : ""}`}
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center p-[14%]">
              <Art
                kind={kind}
                a={tone.a}
                b={tone.b}
                c={tone.c}
                className={`w-full drop-shadow-[5px_5px_0_#111] transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none ${
                  kind === "shoe" ? "-rotate-12" : ""
                } ${soldOut ? "grayscale" : ""}`}
              />
            </div>
          )}

          {badge && (
            <span
              className="absolute bottom-2 right-2 z-20 rotate-3 border-2 border-[#111] px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.06em] text-[#111]"
              style={{ background: badge.bg }}
            >
              {badge.text}
            </span>
          )}
          {soldOut && (
            <span className="stamp stamp-in display absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 px-3 py-1 text-xl sm:text-3xl">
              <span className="inline-block -rotate-12">Agotado</span>
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col px-0.5 pt-3">
          {product.subcategory && (
            <p className="text-[0.65rem] uppercase tracking-[0.18em] text-[#111]/60">{product.subcategory}</p>
          )}
          <h3 className="display mt-1 text-base leading-[1.05] sm:text-xl">
            <Link href={`/producto/${product.id}`} className="hover:underline">{product.name}</Link>
          </h3>
          {product.description && (
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#111]/65">{product.description}</p>
          )}

          {needsSize && !soldOut && (
            <div className="mt-3">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2">
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.08em] text-[#111]/60">Talla</p>
                {esZapato && <GuiaTallas genero={product.gender ?? undefined} />}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {variants.map((v) => {
                  const out = v.stock <= 0;
                  const active = chosen === v.size;
                  return (
                    <button
                      key={v.id}
                      disabled={out}
                      onClick={() => setSelected(v.size)}
                      aria-pressed={active}
                      className={`grid h-9 min-w-9 place-items-center border-2 px-1.5 text-xs font-bold transition-all duration-150 ${
                        out
                          ? "cursor-not-allowed border-[#111]/15 text-[#111]/25 line-through"
                          : active
                          ? "border-[#111] bg-[#60BCBE] text-[#111] shadow-[2px_2px_0_#111]"
                          : "border-[#111]/40 hover:border-[#111]"
                      }`}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-auto flex items-end justify-between gap-2 border-t-2 border-dashed border-[#111] pt-3">
            <p className="display text-lg leading-none sm:text-2xl">{showPrices ? cop.format(product.price) : ""}</p>
            <span aria-hidden className="barcode hidden shrink-0 sm:block" />
          </div>

          {soldOut ? (
            <a
              href={askHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btn} border-[#111] bg-[#f4f1ea] text-[#111] hover:bg-[#60BCBE]`}
            >
              ¿Hay en otra talla?
            </a>
          ) : canOrder ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btn} border-[#111] bg-[#111] text-[#f4f1ea] hover:bg-[#60BCBE] hover:text-[#111]`}
            >
              Pedir por WhatsApp
            </a>
          ) : (
            <span className={`${btn} cursor-not-allowed border-[#111]/25 text-[#111]/45`}>Elige una talla</span>
          )}
        </div>
      </div>
    </article>
  );
}
function ComingCard({ product, tone }: { product: Product; tone: Tone }) {
  const sizes = product.expected_sizes ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const chosen = selected ?? (sizes.length === 1 ? sizes[0] : null);

  const message =
    `Hola, quiero que me avisen cuando llegue esta pieza:\n${product.name}` +
    (chosen ? `\nTalla: ${chosen}` : "");
  const href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;

  return (
    <article className="w-[74%] shrink-0 snap-start sm:w-auto">
      <div className="tag flex h-full flex-col p-2.5 sm:p-3.5">
        <div className="relative aspect-square overflow-hidden border-2 border-[#111]" style={{ background: product.image_url ? "#fff" : tone.glow }}>
          {product.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.image_url} alt={product.name} loading="lazy" className="h-full w-full object-contain" />
          )}
          <span className="absolute left-2 top-2 -rotate-3 border-2 border-[#111] bg-[#60BCBE] px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] text-[#111]">
            Por llegar
          </span>
        </div>

        <div className="flex flex-1 flex-col pt-3">
          <h3 className="display text-base leading-[1.05] sm:text-xl">{product.name}</h3>

          {sizes.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-[0.65rem] font-bold uppercase tracking-[0.08em] text-[#111]/60">
                Tallas que llegan
              </p>
              <div className="flex flex-wrap gap-1.5">
                {sizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSelected(s)}
                    aria-pressed={chosen === s}
                    className={`grid h-9 min-w-9 place-items-center border-2 px-1.5 text-xs font-bold transition-all duration-150 ${
                      chosen === s
                        ? "border-[#111] bg-[#60BCBE] text-[#111] shadow-[2px_2px_0_#111]"
                        : "border-[#111]/40 hover:border-[#111]"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-auto block w-full border-2 border-[#111] bg-[#111] px-4 py-3 text-center text-xs font-bold uppercase tracking-[0.12em] text-[#f4f1ea] transition-colors hover:bg-[#60BCBE] hover:text-[#111]"
            style={{ marginTop: "1rem" }}
          >
            Avísame cuando llegue
          </a>
        </div>
      </div>
    </article>
  );
}
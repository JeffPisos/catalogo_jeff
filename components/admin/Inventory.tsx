"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { PRODUCT_SELECT, cop, sizeRank, card, type AdminProduct } from "./shared";

type Sold = { units: number; revenue: number; last: string };
type Status = "disponible" | "vendido" | "sin stock" | "oculto" | "por llegar";
type Row = { p: AdminProduct; stock: number; status: Status };

const FILTERS = [
  { v: "todos", label: "Todos" },
  { v: "disponible", label: "Disponibles" },
  { v: "vendido", label: "Vendidos" },
  { v: "oculto", label: "Ocultos" },
  { v: "por llegar", label: "Por llegar" },
] as const;

const badge: Record<Status, string> = {
  disponible: "bg-[#e3f5e8] text-[#1e7a35]",
  vendido: "bg-[#e8e8ed] text-[#1d1d1f]",
  "sin stock": "bg-[#e8e8ed] text-[#6e6e73]",
  oculto: "bg-[#fff1cc] text-[#8a5a00]",
  "por llegar": "bg-[#e8f1fd] text-[#0071e3]",
};

function Photo({ p, dim }: { p: AdminProduct; dim: boolean }) {
  if (!p.image_url) return <div className="grid h-full place-items-center text-xs text-[#8e8e93]">Sin foto</div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.image_url} alt={p.name} loading="lazy" decoding="async" className={`h-full w-full object-cover ${dim ? "opacity-60" : ""}`} />
  );
}


function Sizes({ p }: { p: AdminProduct }) {
    if (p.coming_soon)
    return (
      <div className="flex flex-wrap gap-1">
        {(p.expected_sizes ?? []).map((s) => (
          <span key={s} className="rounded-md bg-[#e8f1fd] px-1.5 py-0.5 text-xs font-medium text-[#0071e3]">{s}</span>
        ))}
      </div>
    );
  const sizes = [...p.variants].sort((a, b) => sizeRank(a.size) - sizeRank(b.size));
  return (

    <div className="flex flex-wrap gap-1">
      {sizes.map((v) => (
        <span key={v.id} className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${v.stock > 0 ? "bg-[#f5f5f7]" : "text-[#c7c7cc] line-through"}`}>
          {v.size}
          {v.stock > 1 ? ` x${v.stock}` : ""}
          
        </span>
        
      ))}
    </div>
  );
}

function SoldLine({ s }: { s?: Sold }) {
  if (!s) return null;
  return (
    <p className="text-xs text-[#6e6e73]">
      Vendido el {new Date(s.last).toLocaleDateString("es-CO", { day: "numeric", month: "short" })}, {cop.format(s.revenue)}
    </p>
  );
}

export default function Inventory() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [sold, setSold] = useState<Record<string, Sold>>({});
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["v"]>("todos");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const [p, s] = await Promise.all([
        supabase.from("products").select(PRODUCT_SELECT).order("created_at", { ascending: false }),
        supabase.from("sales").select("quantity, unit_price, sold_at, variants(product_id)").order("sold_at", { ascending: false }).limit(5000),
      ]);
      if (p.error || s.error) setError((p.error ?? s.error)!.message);
      setProducts((p.data ?? []) as unknown as AdminProduct[]);
      const map: Record<string, Sold> = {};
      for (const row of (s.data ?? []) as unknown as {
        quantity: number; unit_price: number; sold_at: string; variants: { product_id: string } | null;
      }[]) {
        const pid = row.variants?.product_id;
        if (!pid) continue;
        const cur = map[pid] ?? { units: 0, revenue: 0, last: row.sold_at };
        cur.units += row.quantity;
        cur.revenue += row.quantity * row.unit_price;
        map[pid] = cur;
      }
      setSold(map);
      setLoading(false);
    })();
  }, []);

  const rows: Row[] = useMemo(
    () =>
      products.map((p) => {
        const stock = p.variants.reduce((s, v) => s + v.stock, 0);
        const status: Status = !p.active ? "oculto" : p.coming_soon ? "por llegar" : stock > 0 ? "disponible" : sold[p.id] ? "vendido" : "sin stock";
        return { p, stock, status };
      }),
    [products, sold]
  );

  const available = rows.filter((r) => r.status === "disponible");
  const totals = {
    pieces: available.reduce((s, r) => s + r.stock, 0),
    saleValue: available.reduce((s, r) => s + r.stock * r.p.price, 0),
    invested: available.reduce((s, r) => s + r.stock * (r.p.cost ?? 0), 0),
    unitsSold: Object.values(sold).reduce((s, x) => s + x.units, 0),
  };

  const shown = rows.filter((r) => {
    if (filter !== "todos" && r.status !== filter) return false;
    if (q && !`${r.p.name} ${r.p.subcategory ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  if (loading) return <p className="text-[#6e6e73]">Cargando inventario…</p>;

  const stat = (label: string, value: string, note?: string) => (
    <div className={card}>
      <p className="text-[13px] font-medium text-[#6e6e73]">{label}</p>
      <p className="mt-1 break-words text-[22px] font-bold leading-tight tracking-tight sm:text-[28px]">{value}</p>
      {note && <p className="mt-0.5 text-xs text-[#6e6e73]">{note}</p>}
    </div>
  );

  return (
    <div>
      {error && <p className="mb-4 text-sm font-medium text-[#d70015]">{error}</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat("Piezas disponibles", String(totals.pieces), `${available.length} productos`)}
        {stat("Valor de venta", cop.format(totals.saleValue))}
        {stat("Invertido en stock", cop.format(totals.invested), "Lo que costó lo disponible")}
        {stat("Piezas vendidas", String(totals.unitsSold), "Desde el inicio")}
      </div>

      <div className="relative mt-7">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8e8e93]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          className="w-full rounded-xl bg-black/[0.06] py-2.5 pl-10 pr-4 text-base outline-none placeholder:text-[#8e8e93] focus:bg-black/[0.09]"
          placeholder="Buscar"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
        {FILTERS.map((f) => {
          const count = f.v === "todos" ? rows.length : rows.filter((r) => r.status === f.v).length;
          return (
            <button
              key={f.v}
              onClick={() => setFilter(f.v)}
              aria-pressed={filter === f.v}
              className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-medium transition-colors ${
                filter === f.v ? "bg-[#1d1d1f] text-white" : "bg-white text-[#1d1d1f]"
              }`}
            >
              {f.label} <span className="opacity-50">{count}</span>
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <p className="mt-12 text-center text-[#6e6e73]">No hay productos con este filtro.</p>
      ) : (
        <>
          {/* Celular: lista */}
          <div className="mt-4 divide-y divide-black/[0.06] overflow-hidden rounded-[20px] bg-white sm:hidden">
            {shown.map(({ p, stock, status }) => (
              <div key={p.id} className="flex gap-3 p-3">
                <div className="h-[76px] w-[76px] shrink-0 overflow-hidden rounded-xl bg-[#e8e8ed]">
                  <Photo p={p} dim={status === "vendido"} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-semibold">{p.name}</p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${badge[status]}`}>{status}</span>
                  </div>
                  <p className="text-sm text-[#6e6e73]">
                    {cop.format(p.price)}
                    {status === "disponible" && <span>, {stock} {stock === 1 ? "pieza" : "piezas"}</span>}
                  </p>
                  <div className="mt-1.5"><Sizes p={p} /></div>
                  <SoldLine s={sold[p.id]} />
                </div>
              </div>
            ))}
          </div>

          {/* Computador: tarjetas */}
          <div className="mt-4 hidden grid-cols-3 gap-4 sm:grid lg:grid-cols-4">
            {shown.map(({ p, stock, status }) => (
              <div key={p.id} className="overflow-hidden rounded-[20px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                <div className="relative aspect-square bg-[#e8e8ed]">
                  <Photo p={p} dim={status === "vendido"} />
                  <span className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${badge[status]}`}>{status}</span>
                </div>
                <div className="p-3.5">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="text-sm text-[#6e6e73]">
                    {cop.format(p.price)}
                    {p.cost ? <span>, costo {cop.format(p.cost)}</span> : null}
                  </p>
                  <div className="mt-2"><Sizes p={p} /></div>
                  <div className="mt-2"><SoldLine s={sold[p.id]} /></div>
                  {status === "disponible" && stock === 1 && <p className="mt-2 text-xs font-medium text-[#b25000]">Última pieza</p>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { PRODUCT_SELECT, cop, sizeRank, card, field, btnLight, type AdminProduct, type Category } from "./shared";

type Filter = "todos" | "bajo" | "agotado";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "bajo", label: "Poco stock" },
  { value: "agotado", label: "Agotados" },
];

const stockOf = (p: AdminProduct) => (p.variants ?? []).reduce((s, v) => s + v.stock, 0);

export default function Inventory() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("todos");
  const [categoryId, setCategoryId] = useState<number | "todas">("todas");

  const load = useCallback(async () => {
    setLoading(true);
    const [p, c] = await Promise.all([
      supabase.from("products").select(PRODUCT_SELECT).order("created_at", { ascending: false }),
      supabase.from("categories").select("id, name").order("sort_order"),
    ]);
    if (p.error || c.error) setError((p.error ?? c.error)!.message);
    else setError("");
    setProducts((p.data ?? []) as unknown as AdminProduct[]);
    setCategories((c.data ?? []) as Category[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const categoryName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  // Resumen general
  const summary = useMemo(() => {
    let units = 0;
    let value = 0;
    let cost = 0;
    let soldOut = 0;
    let low = 0;
    for (const p of products) {
      const s = stockOf(p);
      units += s;
      value += s * p.price;
      cost += s * (p.cost ?? 0);
      if (s === 0) soldOut++;
      else if (s <= 2) low++;
    }
    return { units, value, cost, soldOut, low };
  }, [products]);

  const visible = products.filter((p) => {
    const s = stockOf(p);
    if (filter === "agotado" && s !== 0) return false;
    if (filter === "bajo" && (s === 0 || s > 2)) return false;
    if (categoryId !== "todas" && p.category_id !== categoryId) return false;
    if (query && !p.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  if (loading) return <p className="text-black/60">Cargando inventario…</p>;

  return (
    <div className="flex flex-col gap-6">
      {/* Resumen */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Unidades en bodega" value={String(summary.units)} />
        <Stat label="Valor a precio de venta" value={cop.format(summary.value)} />
        <Stat label="Costo de lo que hay" value={cop.format(summary.cost)} />
        <Stat
          label="Agotados / poco stock"
          value={`${summary.soldOut} / ${summary.low}`}
          warn={summary.soldOut + summary.low > 0}
        />
      </div>

      {/* Buscador y filtros */}
      <div className={`${card} flex flex-col gap-3`}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            className={field}
            placeholder="Buscar por nombre"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={`${field} sm:max-w-[220px]`}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value === "todas" ? "todas" : Number(e.target.value))}
          >
            <option value="todas">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                filter === f.value ? "bg-[#10122b] text-white" : "bg-black/[0.06] text-black/70 hover:bg-black/10"
              }`}
            >
              {f.label}
            </button>
          ))}
          <button onClick={load} className={`${btnLight} ml-auto !py-1.5`}>
            Actualizar
          </button>
        </div>
      </div>

      {error && <p className="text-sm font-medium text-[#c2330a]">{error}</p>}

      {/* Lista */}
      {visible.length === 0 ? (
        <p className="py-10 text-center text-black/60">No hay productos con ese filtro.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-black/50">
            {visible.length} {visible.length === 1 ? "producto" : "productos"}
          </p>
          {visible.map((p) => {
            const s = stockOf(p);
            const variants = [...(p.variants ?? [])].sort((a, b) => sizeRank(a.size) - sizeRank(b.size));
            return (
              <div key={p.id} className={`${card} flex gap-4`}>
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#f3f4f7]">
                  {p.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image_url} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="font-semibold">{p.name}</p>
                    <p className="text-sm font-semibold">{cop.format(p.price)}</p>
                  </div>
                  <p className="mt-0.5 text-xs text-black/50">
                    {[p.category_id !== null ? categoryName.get(p.category_id) : null, p.subcategory, p.gender]
                      .filter(Boolean)
                      .join(" · ")}
                    {!p.active && " · Oculto en la tienda"}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {variants.length === 0 && <span className="text-xs text-black/50">Sin tallas cargadas</span>}
                    {variants.map((v) => (
                      <span
                        key={v.id}
                        className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                          v.stock === 0
                            ? "bg-[#fde8e1] text-[#c2330a]"
                            : v.stock <= 1
                            ? "bg-[#fff4d6] text-[#8a5a00]"
                            : "bg-[#f3f4f7] text-black/70"
                        }`}
                      >
                        {v.size}: {v.stock}
                      </span>
                    ))}
                    <span
                      className={`ml-auto rounded-full px-2.5 py-1 text-xs font-bold ${
                        s === 0 ? "bg-[#c2330a] text-white" : s <= 2 ? "bg-[#ffd23f] text-[#10122b]" : "bg-[#10122b] text-white"
                      }`}
                    >
                      {s === 0 ? "Agotado" : `${s} en total`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={`${card} !p-4`}>
      <p className="text-xs font-medium text-black/50">{label}</p>
      <p className={`mt-1 text-xl font-extrabold tracking-tight ${warn ? "text-[#c2330a]" : ""}`}>{value}</p>
    </div>
  );
}
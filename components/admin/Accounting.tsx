"use client";

import { DetalleModal, cuentas, type Ficha } from "@/components/admin/Ficha";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { cop, num, card, field, btnDark, btnLight, labelCls, friendlyError, ck } from "./shared";

type Sale = {
  id: string;
  quantity: number;
  unit_price: number;
  unit_cost: number | null;
  payment_method: string | null;
  sold_at: string;
  variant_id: string;
  variants: { size: string; products: { name: string } | null } | null;
};
type Expense = { id: string; description: string; amount: number; spent_at: string };
type Mode = "semana" | "mes" | "todo";

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const short = (d: Date) => d.toLocaleDateString("es-CO", { day: "numeric", month: "short" });

function rangeOf(mode: Mode, offset: number) {
  const now = new Date();
  if (mode === "mes") {
    const from = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const to = new Date(from.getFullYear(), from.getMonth() + 1, 1);
    return { from, to, label: from.toLocaleDateString("es-CO", { month: "long", year: "numeric" }) };
  }
  if (mode === "semana") {
    const day = (now.getDay() + 6) % 7; // lunes = 0
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day + offset * 7);
    const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7);
    const last = new Date(to.getFullYear(), to.getMonth(), to.getDate() - 1);
    return { from, to, label: `${short(from)} al ${short(last)}` };
  }
  return null;
}

export default function Accounting() {
  const [mode, setMode] = useState<Mode>("mes");
  const [offset, setOffset] = useState(0);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [stockCost, setStockCost] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(ymd(new Date()));
  const [busy, setBusy] = useState(false);
  const [ver, setVer] = useState<string | null>(null);
  const [fichas, setFichas] = useState<Record<string, Ficha>>({});
  useEffect(() => {
    supabase.from("product_ficha").select("product_id, data")
      .then(({ data }) => setFichas(Object.fromEntries((data ?? []).map((x) => [x.product_id, x.data as Ficha]))));
  }, []);

  const r = rangeOf(mode, offset);

  const load = useCallback(async () => {
    const range = rangeOf(mode, offset);
    let sq = supabase
      .from("sales")
      .select("id, quantity, unit_price, unit_cost, payment_method, sold_at, variant_id, variants(size, products(id, name))")
      .order("sold_at", { ascending: false });
    let eq = supabase.from("expenses").select("id, description, amount, spent_at").order("spent_at", { ascending: false });
    if (range) {
      sq = sq.gte("sold_at", range.from.toISOString()).lt("sold_at", range.to.toISOString());
      eq = eq.gte("spent_at", ymd(range.from)).lt("spent_at", ymd(range.to));
    }
    const [s, e, inv] = await Promise.all([sq, eq, supabase.from("products").select("cost, variants(stock)")]);
    if (s.error || e.error) setError((s.error ?? e.error)!.message);
    else setError("");
    setSales((s.data ?? []) as unknown as Sale[]);
    setExpenses((e.data ?? []) as Expense[]);
    setStockCost(
      ((inv.data ?? []) as unknown as { cost: number | null; variants: { stock: number }[] }[]).reduce(
        (sum, p) => sum + (p.cost ?? 0) * p.variants.reduce((a, v) => a + v.stock, 0),
        0
      )
    );
    setLoading(false);
  }, [mode, offset]);

  useEffect(() => {
    load();
  }, [load]);

  const revenue = sales.reduce((s, x) => s + x.quantity * x.unit_price, 0);
  const cogs = sales.reduce((s, x) => s + x.quantity * (x.unit_cost ?? 0), 0);
  const gross = revenue - cogs;
  const spent = expenses.reduce((s, x) => s + x.amount, 0);
  const balance = gross - spent;
  const noCost = sales.filter((x) => !x.unit_cost).length;

  const byProduct = Object.values(
    sales.reduce<Record<string, { id?: string; name: string; units: number; revenue: number; cost: number }>>((acc, x) => {
      const name = x.variants?.products?.name ?? "(producto eliminado)";
      const cur = acc[name] ?? { id: (x.variants?.products as { id?: string } | null)?.id, name, units: 0, revenue: 0, cost: 0 };
      cur.units += x.quantity;
      cur.revenue += x.quantity * x.unit_price;
      cur.cost += x.quantity * (x.unit_cost ?? 0);
      acc[name] = cur;
      return acc;
    }, {})
  ).sort((a, b) => b.revenue - a.revenue);

  const byPay = sales.reduce<Record<string, number>>((acc, x) => {
    const k = x.payment_method ?? "sin dato";
    acc[k] = (acc[k] ?? 0) + x.quantity * x.unit_price;
    return acc;
  }, {});

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!desc.trim() || num(amount) <= 0) return setError("Escribe el concepto y el valor del gasto.");
    setBusy(true);
    setError("");
    try {
      ck(await supabase.from("expenses").insert({ description: desc.trim(), amount: num(amount), spent_at: date }));
      setDesc("");
      setAmount("");
      await load();
    } catch (err) {
      setError(friendlyError(err));
    }
    setBusy(false);
  }

  async function removeExpense(id: string) {
    if (!confirm("¿Borrar este gasto?")) return;
    ck(await supabase.from("expenses").delete().eq("id", id));
    load();
  }

  async function voidSale(s: Sale) {
    if (!confirm("¿Anular esta venta? Las piezas vuelven al inventario.")) return;
    try {
      const cur = await supabase.from("variants").select("stock").eq("id", s.variant_id).single();
      ck(cur);
      ck(await supabase.from("sales").delete().eq("id", s.id));
      ck(await supabase.from("variants").update({ stock: (cur.data?.stock ?? 0) + s.quantity }).eq("id", s.variant_id));
      load();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  const stat = (label: string, value: string, note?: string, tone?: string) => (
    <div className={card}>
      <p className="text-sm font-semibold text-black/55">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold tracking-tight ${tone ?? ""}`}>{value}</p>
      {note && <p className="mt-0.5 text-xs text-black/50">{note}</p>}
    </div>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-2">
          {(["semana", "mes", "todo"] as const).map((m) => (
            <button key={m} onClick={() => { setMode(m); setOffset(0); }} aria-pressed={mode === m}
              className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${mode === m ? "bg-[#10122b] text-white" : "bg-white hover:bg-black/5"}`}>
              {m}
            </button>
          ))}
        </div>
        {r && (
          <div className="flex items-center gap-2">
            <button onClick={() => setOffset((o) => o - 1)} aria-label="Período anterior" className={btnLight}>‹</button>
            <span className="min-w-40 text-center text-sm font-bold capitalize">{r.label}</span>
            <button disabled={offset >= 0} onClick={() => setOffset((o) => o + 1)} aria-label="Período siguiente" className={btnLight}>›</button>
          </div>
        )}
      </div>

      {error && <p className="mt-4 text-sm font-semibold text-[#c2330a]">{error}</p>}
      {loading ? (
        <p className="mt-6 text-black/60">Cargando…</p>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stat("Ingresos por ventas", cop.format(revenue), `${sales.reduce((s, x) => s + x.quantity, 0)} piezas`)}
            {stat("Costo de lo vendido", cop.format(cogs))}
            {stat("Gastos", cop.format(spent), `${expenses.length} registrados`)}
            {stat("Balance", cop.format(balance), "Ingresos, costo y gastos", balance >= 0 ? "text-[#0b7a4d]" : "text-[#c2330a]")}
          </div>
          <p className="mt-3 text-sm text-black/60">
            Ganancia de ventas: <b>{cop.format(gross)}</b>. Todavía tienes <b>{cop.format(stockCost)}</b> invertidos en piezas sin vender (no cuentan como gasto hasta que se venden).
          </p>
          {noCost > 0 && (
            <p className="mt-2 rounded-xl bg-[#ffe3a3] px-4 py-3 text-sm text-[#6b4500]">
              {noCost} {noCost === 1 ? "venta no tiene" : "ventas no tienen"} costo registrado, así que su ganancia aparece completa. Las ventas nuevas guardan el costo solas.
            </p>
          )}

          <h2 className="mt-10 text-xl font-extrabold">Por producto</h2>
          {byProduct.length === 0 ? (
            <p className="mt-2 text-black/55">No hay ventas en este período.</p>
          ) : (
            <div className={`${card} mt-3 overflow-x-auto`}>
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-black/10 text-black/55">
                    <th className="py-2 pr-3 font-semibold">Producto</th>
                    <th className="pr-3 font-semibold">Uds.</th>
                    <th className="pr-3 font-semibold">Ingresos</th>
                    <th className="pr-3 font-semibold">Costo</th>
                    <th className="font-semibold">Ganancia</th>
                  </tr>
                </thead>
                <tbody>
                  {byProduct.map((x) => (
                    <tr key={x.name} className="border-b border-black/5 last:border-0">
                      <td className="py-2.5 pr-3 font-semibold"><button type="button" className="text-left underline" onClick={() => setVer(x.id ?? null)}>{x.name}</button></td>
                      <td className="pr-3">{x.units}</td>
                      <td className="pr-3">{cop.format(x.revenue)}</td>
                      <td className="pr-3">{cop.format(x.cost)}</td>
                      <td className="font-bold">{cop.format(x.revenue - x.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {Object.keys(byPay).length > 0 && (
            <p className="mt-3 text-sm text-black/60">
              Cobrado por:{" "}
              {Object.entries(byPay).map(([k, v], i) => (
                <span key={k}>{i > 0 ? ", " : ""}<b className="capitalize">{k}</b> {cop.format(v)}</span>
              ))}
            </p>
          )}

          <h2 className="mt-10 text-xl font-extrabold">Gastos</h2>
          <form onSubmit={addExpense} className={`${card} mt-3 grid gap-3 sm:grid-cols-[1fr_9rem_9rem_auto] sm:items-end`}>
            <div>
              <label className={labelCls}>Concepto</label>
              <input className={field} placeholder="Empaques, envíos, publicidad…" value={desc} onChange={(e) => setDesc(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Valor (COP)</label>
              <input className={field} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Fecha</label>
              <input className={field} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <button disabled={busy} className={btnDark}>Agregar</button>
          </form>
          {expenses.length > 0 && (
            <div className={`${card} mt-3`}>
              {expenses.map((x) => (
                <div key={x.id} className="flex items-center gap-3 border-b border-black/5 py-2.5 last:border-0">
                  <span className="w-20 shrink-0 text-sm text-black/55">{short(new Date(`${x.spent_at}T12:00:00`))}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{x.description}</span>
                  <span className="font-bold">{cop.format(x.amount)}</span>
                  <button onClick={() => removeExpense(x.id)} aria-label={`Borrar gasto ${x.description}`} className="text-sm text-black/40 hover:text-[#c2330a]">Borrar</button>
                </div>
              ))}
            </div>
          )}

          <h2 className="mt-10 text-xl font-extrabold">Ventas del período</h2>
          {sales.length === 0 ? (
            <p className="mt-2 text-black/55">Todavía no hay ventas aquí.</p>
          ) : (
            <div className={`${card} mt-3`}>
              {sales.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-black/5 py-2.5 last:border-0">
                  <span className="w-20 shrink-0 text-sm text-black/55">{short(new Date(s.sold_at))}</span>
                  <span className="min-w-0 flex-1 font-semibold">
                    <button type="button" className="text-left underline" onClick={() => setVer((s.variants?.products as { id?: string } | null)?.id ?? null)}>
                      {s.variants?.products?.name ?? "(eliminado)"}
                    </button>{" "}<span className="font-normal text-black/55">talla {s.variants?.size}, x{s.quantity}</span>
                    <span className="block text-sm font-normal text-black/55">
                      {(() => {
                        const f = fichas[(s.variants?.products as { id?: string } | null)?.id ?? ""];
                        const costo = s.unit_cost ?? 0;
                        const c = f ? cuentas(f) : null;
                        return [`Costo ${cop.format(costo * s.quantity)}`, `Ganancia ${cop.format((s.unit_price - costo) * s.quantity)}`,
                          f?.d.cliente, f?.d.plan === "cuotas" ? `${f.pagos.length}/${f.d.cuotas} cuotas` : null,
                          c && f.pagos.length > 0 ? (c.pagado >= c.venta ? "Pagado" : `Debe ${cop.format(c.venta - c.pagado)}`) : null]
                          .filter(Boolean).join(" · ");
                      })()}
                    </span>
                  </span>
                  <span className="text-sm capitalize text-black/55">{s.payment_method}</span>
                  <span className="font-bold">{cop.format(s.quantity * s.unit_price)}</span>
                  <button onClick={() => voidSale(s)} className="text-sm text-black/40 hover:text-[#c2330a]">Anular</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {ver && <DetalleModal id={ver} onClose={() => setVer(null)} />}
    </div>
  );
}
"use client";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Pago = { fecha: string; valor: string; metodo: string; banco: string };
type Data = Record<string, string>;
export type Ficha = { d: Data; pagos: Pago[]; gastos?: { concepto: string; valor: string }[] };
const IMPUESTO = 0.07; // 7 %, como en el Excel

const BANCOS = ["Bancolombia", "Nequi", "Daviplata", "Davivienda", "Banco de Bogotá", "BBVA", "Otro"];
const cop = (n: number) => n.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const usd = (v?: string) => Number((v ?? "").replace(",", ".")) || 0;
const pesos = (v?: string) => Number((v ?? "").replace(/\D/g, "")) || 0;
const input = "mt-1 w-full rounded-xl bg-[#f3f4f7] px-3 py-2 text-sm";

export function cuentas({ d, pagos, gastos = [] }: Ficha) {
  const tasa = pesos(d.dolar);
  const precio = usd(d.precio) * tasa;
  const impuesto = usd(d.impuesto) * tasa;
  const extra = gastos.reduce((s, g) => s + pesos(g.valor), 0);
  const total = precio + impuesto + pesos(d.envio) + extra;
  const venta = pesos(d.venta);
  const pagado = pagos.reduce((s, p) => s + pesos(p.valor), 0);
  return { precio, impuesto, extra, total, venta, pagado, ganancia: venta - total };
}

function Resumen({ f }: { f: Ficha }) {
  const c = cuentas(f);
  // El envío se escribe en pesos; aquí se muestra su equivalente en dólares
  const tasa = pesos(f.d.dolar);
  const envioUsd = tasa ? pesos(f.d.envio) / tasa : 0;
  const filas = [
    ["Precio", `US$ ${usd(f.d.precio).toFixed(2)}`, cop(c.precio)],
    ["Impuesto", `US$ ${usd(f.d.impuesto).toFixed(2)}`, cop(c.impuesto)],
    ["Envío", `US$ ${envioUsd.toFixed(2)}`, cop(pesos(f.d.envio))],
    ...(f.gastos ?? []).map((g) => [g.concepto || "Gasto", tasa ? `US$ ${(pesos(g.valor) / tasa).toFixed(2)}` : "", cop(pesos(g.valor))]),
    ["Total", `US$ ${(usd(f.d.precio) + usd(f.d.impuesto) + envioUsd + (tasa ? c.extra / tasa : 0)).toFixed(2)}`, cop(c.total)],
  ];
  return (
    <div className="mt-3 text-sm">
      <table className="w-full">
        <tbody>
          {filas.map(([a, b, v], n) => (
            <tr key={n} className="border-b border-black/10">
              <td className="py-1.5 font-semibold">{a}</td><td>{b}</td><td className="text-right">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2">Dólar: {cop(pesos(f.d.dolar))}</p>
      {c.venta > 0 && (
        <p>
          Venta: {cop(c.venta)} · Ganancia: <b className={c.ganancia < 0 ? "text-[#c2330a]" : "text-[#0b7a4d]"}>{cop(c.ganancia)}</b>
          {(f.d.cliente || f.pagos.length > 0) && (c.pagado >= c.venta ? " · PAGADO" : ` · Falta ${cop(c.venta - c.pagado)}`)}
        </p>
      )}
    </div>
  );
}

type Campo = [string, string, string?];
const COMPRA: Campo[] = [["llegada", "Fecha de llegada", "date"], ["marca", "Marca"], ["tienda", "Comprado en"],
  ["precio", "Precio de compra (US$)"], ["impuesto", "Impuesto (US$)"], ["envio", "Envío (COP)"], ["envioUsd", "Envío (US$)"], ["dolar", "Valor del dólar (COP)"],
  ["venta", "Precio de venta (COP)"]];
const CLIENTE: Campo[] = [["fechaVenta", "Fecha de venta", "date"], ["cliente", "Nombre del cliente"],
  ["telefono", "Teléfono"], ["documento", "Documento"], ["ciudad", "Ciudad y dirección"]];

export const fichaVacia = (): Ficha => ({ d: {}, pagos: [] });

// Precio y costo de la tienda salen SIEMPRE de la ficha
export function valores(f: Ficha) {
  if (usd(f.d.precio) > 0 && !pesos(f.d.dolar)) throw new Error("Falta el valor del dólar.");
  const c = cuentas(f);
  return { price: c.venta, cost: Math.round(c.total) };
}

export async function leerFicha(id: string) {
  const { data, error } = await supabase.from("product_ficha").select("data").eq("product_id", id).maybeSingle();
  if (error) throw error;
  return (data?.data as Ficha) ?? fichaVacia();
}

export async function guardarFicha(id: string, nombre: string, f: Ficha) {
  const { error } = await supabase.from("product_ficha")
    .upsert({ product_id: id, data: { ...f, nombre }, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export function FichaCampos({ f, setF, coming }: { f: Ficha; setF: (f: Ficha) => void; coming: boolean }) {
  // Al escribir un dato se completan los que dependen de él
  const set = (k: string, v: string) => {
    const d = { ...f.d, [k]: v };
    const impuestoDe = (p?: string) => (usd(p) ? (usd(p) * IMPUESTO).toFixed(2) : "");
    // no se pisa un impuesto escrito a mano
    if (k === "precio" && (!f.d.impuesto || f.d.impuesto === impuestoDe(f.d.precio))) d.impuesto = impuestoDe(v);
    if (k === "envio") d.envioUsd = "";
    if ((k === "envioUsd" || k === "dolar") && d.envioUsd) d.envio = String(Math.round(usd(d.envioUsd) * pesos(d.dolar)) || "");
    setF({ ...f, d });
  };
  const gastos = f.gastos ?? [];
  const setGasto = (i: number, k: "concepto" | "valor", v: string) =>
    setF({ ...f, gastos: gastos.map((g, j) => (j === i ? { ...g, [k]: v } : g)) });
  const valorDe = (k: string) =>
    k === "envioUsd" && !f.d.envioUsd && pesos(f.d.dolar) && pesos(f.d.envio) ? (pesos(f.d.envio) / pesos(f.d.dolar)).toFixed(2) : f.d[k] ?? "";
  const setPago = (i: number, k: keyof Pago, v: string) =>
    setF({ ...f, pagos: f.pagos.map((p, j) => (j === i ? { ...p, [k]: v } : p)) });
  const campos = (lista: Campo[]) => lista.map(([k, label, type]) => (
    <label key={k} className="text-xs font-semibold">
      {label}
      <input type={type ?? "text"} value={valorDe(k)} onChange={(e) => set(k, e.target.value)} className={input} />
    </label>
  ));
  return (
    <div className="rounded-2xl border border-black/10 bg-white p-4">
      <h3 className="mb-3 font-extrabold">Ficha de compra y venta</h3>
      <div className="grid grid-cols-2 gap-3">{campos(COMPRA)}</div>
      {gastos.map((g, i) => (
        <div key={i} className="mt-2 grid grid-cols-[1fr_1fr_auto] items-center gap-2">
          <input list="gastos-comunes" placeholder="Concepto" aria-label="Concepto del gasto" value={g.concepto} onChange={(e) => setGasto(i, "concepto", e.target.value)} className={input} />
          <input inputMode="numeric" placeholder="Valor (COP)" aria-label="Valor del gasto" value={g.valor} onChange={(e) => setGasto(i, "valor", e.target.value)} className={input} />
          <button type="button" aria-label="Quitar gasto" onClick={() => setF({ ...f, gastos: gastos.filter((_, j) => j !== i) })} className="px-2 text-[#c2330a]">✕</button>
        </div>
      ))}
      <datalist id="gastos-comunes">
        {["Bolsa", "Cordones", "Limpieza", "Caja", "Envío al cliente"].map((o) => <option key={o} value={o} />)}
      </datalist>
      <button type="button" onClick={() => setF({ ...f, gastos: [...gastos, { concepto: "", valor: "" }] })}
        className="mt-3 text-sm font-semibold text-[#0071e3]">+ Agregar gasto adicional</button>
      <Resumen f={f} />
      {/* Solo un producto publicado se puede vender */}
      {!coming && (
        <details className="mt-4">
          <summary className="cursor-pointer font-semibold text-[#0071e3]">Datos de la venta y pagos</summary>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {campos(CLIENTE)}
            <label className="text-xs font-semibold">Forma de pago
              <select value={f.d.plan ?? "contado"} onChange={(e) => set("plan", e.target.value)} className={input}>
                <option value="contado">De contado</option><option value="cuotas">A cuotas</option>
              </select>
            </label>
            {f.d.plan === "cuotas" && campos([["cuotas", "Número de cuotas", "number"]])}
          </div>
          {f.pagos.map((p, i) => (
            <div key={i} className="mt-3 grid grid-cols-2 gap-2 border-b border-black/10 pb-2">
              <input type="date" aria-label="Fecha del pago" value={p.fecha} onChange={(e) => setPago(i, "fecha", e.target.value)} className={input} />
              <input placeholder="Valor (COP)" value={p.valor} onChange={(e) => setPago(i, "valor", e.target.value)} className={input} />
              <select aria-label="Método" value={p.metodo} onChange={(e) => setPago(i, "metodo", e.target.value)} className={input}>
                <option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option>
              </select>
              {p.metodo === "transferencia" && (
                <select aria-label="Banco" value={p.banco} onChange={(e) => setPago(i, "banco", e.target.value)} className={input}>
                  <option value="">Escoge el banco</option>
                  {BANCOS.map((b) => <option key={b}>{b}</option>)}
                </select>
              )}
              <button type="button" onClick={() => setF({ ...f, pagos: f.pagos.filter((_, j) => j !== i) })} className="text-left text-xs text-[#c2330a]">Quitar pago</button>
            </div>
          ))}
          <button type="button" onClick={() => setF({ ...f, pagos: [...f.pagos, { fecha: "", valor: "", metodo: "efectivo", banco: "" }] })}
            className="mt-2 text-sm font-semibold text-[#0071e3]">+ Agregar pago</button>
        </details>
      )}
    </div>
  );
}

// Ventana con toda la información de un producto
export function DetalleModal({ id, onClose }: { id: string; onClose: () => void }) {
  type P = { name: string; price: number; cost: number | null; description: string | null; is_new: boolean | null; has_box: boolean | null; variants: { size: string; stock: number }[] };
  const [info, setInfo] = useState<{ p: P; f: Ficha } | null>(null);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    Promise.all([
      supabase.from("products").select("name, price, cost, description, is_new, has_box, variants(size, stock)").eq("id", id).single(),
      leerFicha(id),
    ]).then(([p, f]) => (p.error ? setError(p.error.message) : setInfo({ p: p.data as unknown as P, f })))
      .catch((e) => setError(e.message));
  }, [id]);
  const p = info?.p, f = info?.f;
  return (
    <dialog ref={ref} onClose={onClose} className="m-auto max-h-[90vh] w-[min(94vw,32rem)] overflow-y-auto rounded-2xl p-5 text-sm backdrop:bg-black/50">
      <button type="button" onClick={onClose} className="float-right font-bold" aria-label="Cerrar">✕</button>
      {!p || !f ? <p>{error || "Cargando…"}</p> : (
        <div className="space-y-2">
          <h3 className="text-lg font-bold">{p.name}</h3>
          <p>{[p.is_new !== null && (p.is_new ? "Nuevo" : "Usado"), p.has_box !== null && (p.has_box ? "Con caja" : "Sin caja"), f.d.marca, f.d.tienda, f.d.llegada && `Llegó ${f.d.llegada}`].filter(Boolean).join(" · ")}</p>
          <p>Tallas: {p.variants.map((v) => `${v.size} (${v.stock ? v.stock : "vendida"})`).join(", ") || "por llegar"}</p>
          {p.description && <p>{p.description}</p>}
          <p>Precio publicado: <b>{cop(p.price)}</b> · Costo: <b>{cop(p.cost ?? 0)}</b></p>
          <Resumen f={f} />
          {f.d.cliente && <p>Cliente: {[f.d.cliente, f.d.telefono, f.d.documento, f.d.ciudad].filter(Boolean).join(" · ")}</p>}
          {f.d.fechaVenta && <p>Vendido el {f.d.fechaVenta} · {f.d.plan === "cuotas" ? `${f.d.cuotas} cuotas` : "De contado"}</p>}
          {f.pagos.map((g, i) => <p key={i}>Pago {i + 1}: {g.fecha} · {cop(pesos(g.valor))} · {g.metodo} {g.metodo === "transferencia" ? g.banco : ""}</p>)}
          <button type="button" className="rounded-full bg-[#10122b] px-5 py-2.5 font-semibold text-white"
            onClick={() => { sessionStorage.setItem("editar", id); window.dispatchEvent(new Event("editar-producto")); }}>
            Editar producto
          </button>
        </div>
      )}
    </dialog>
  );
}
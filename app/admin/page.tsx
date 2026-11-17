"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Variant = { id: string; size: string; stock: number };
type Product = {
  id: string;
  name: string;
  price: number;
  subcategory: string | null;
  gender: string | null;
  variants: Variant[];
};
type Sale = {
  id: string;
  quantity: number;
  unit_price: number;
  payment_method: string | null;
  sold_at: string;
  variants: { size: string; products: { name: string } | null } | null;
};

const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
function sizeRank(size: string) {
  const i = SIZE_ORDER.indexOf(size.toUpperCase());
  if (i >= 0) return i;
  const n = parseFloat(size);
  return isNaN(n) ? 1000 : 100 + n;
}

const inputCls = "border border-neutral-400 bg-white px-3 py-2 text-sm";
const btnCls =
  "bg-[#14171a] px-3 py-2 text-sm font-bold text-white hover:bg-black disabled:opacity-50";

export default function AdminPage() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (session === undefined) {
    return <p className="p-8 text-neutral-600">Cargando…</p>;
  }
  if (!session) return <Login />;
  return <Panel />;
}

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError("Correo o contraseña incorrectos.");
    setLoading(false);
  }

  return (
    <main className="mx-auto max-w-sm px-4 pt-24">
      <h1 className="text-3xl font-black">Panel de la tienda</h1>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-3">
        <input
          className={inputCls}
          type="email"
          placeholder="Correo"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className={inputCls}
          type="password"
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button className={btnCls} disabled={loading}>
          {loading ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}

function Panel() {
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [p, s] = await Promise.all([
      supabase
        .from("products")
        .select("id, name, price, subcategory, gender, variants(id, size, stock)")
        .order("name"),
      supabase
        .from("sales")
        .select("id, quantity, unit_price, payment_method, sold_at, variants(size, products(name))")
        .order("sold_at", { ascending: false })
        .limit(30),
    ]);
    if (p.error || s.error) setError((p.error ?? s.error)!.message);
    setProducts((p.data ?? []) as unknown as Product[]);
    setSales((s.data ?? []) as unknown as Sale[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const today = new Date().toDateString();
  const todayTotal = sales
    .filter((s) => new Date(s.sold_at).toDateString() === today)
    .reduce((sum, s) => sum + s.quantity * s.unit_price, 0);

  return (
    <main className="mx-auto max-w-4xl px-4 pb-24 pt-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black">Panel de la tienda</h1>
        <button className={btnCls} onClick={() => supabase.auth.signOut()}>
          Salir
        </button>
      </div>

      <p className="mt-4 text-lg">
        Vendido hoy: <strong>{cop.format(todayTotal)}</strong>
      </p>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}

      <h2 className="mt-10 text-2xl font-black">Inventario</h2>
      <div className="mt-4 flex flex-col gap-6">
        {products.map((p) => (
          <div key={p.id} className="border border-neutral-400 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-bold">{p.name}</h3>
              <span className="text-sm text-neutral-600">
                {p.subcategory} · {p.gender} · {cop.format(p.price)}
              </span>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              {[...p.variants]
                .sort((a, b) => sizeRank(a.size) - sizeRank(b.size))
                .map((v) => (
                  <VariantRow key={v.id} product={p} variant={v} onChange={load} />
                ))}
            </div>
          </div>
        ))}
      </div>

      <h2 className="mt-12 text-2xl font-black">Últimas ventas</h2>
      {sales.length === 0 ? (
        <p className="mt-3 text-neutral-600">Todavía no hay ventas registradas.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-400">
                <th className="py-2 pr-4">Fecha</th>
                <th className="pr-4">Producto</th>
                <th className="pr-4">Talla</th>
                <th className="pr-4">Cant.</th>
                <th className="pr-4">Total</th>
                <th>Pago</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id} className="border-b border-neutral-300">
                  <td className="py-2 pr-4">
                    {new Date(s.sold_at).toLocaleString("es-CO", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </td>
                  <td className="pr-4">{s.variants?.products?.name}</td>
                  <td className="pr-4">{s.variants?.size}</td>
                  <td className="pr-4">{s.quantity}</td>
                  <td className="pr-4">{cop.format(s.quantity * s.unit_price)}</td>
                  <td>{s.payment_method}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

function VariantRow({
  product,
  variant,
  onChange,
}: {
  product: Product;
  variant: Variant;
  onChange: () => void;
}) {
  const [stock, setStock] = useState(String(variant.stock));
  const [selling, setSelling] = useState(false);
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState(String(product.price));
  const [payment, setPayment] = useState("efectivo");
  const [msg, setMsg] = useState("");

  async function saveStock() {
    const n = parseInt(stock, 10);
    if (isNaN(n) || n < 0) return setMsg("Stock inválido.");
    const { error } = await supabase.from("variants").update({ stock: n }).eq("id", variant.id);
    setMsg(error ? error.message : "Guardado.");
    onChange();
  }

  async function sell() {
    const q = parseInt(qty, 10);
    const pr = parseInt(price, 10);
    if (isNaN(q) || q < 1 || isNaN(pr)) return setMsg("Revisa cantidad y precio.");
    const { error } = await supabase.from("sales").insert({
      variant_id: variant.id,
      quantity: q,
      unit_price: pr,
      payment_method: payment,
    });
    if (error) {
      setMsg(error.message.includes("check") ? "No hay stock suficiente." : error.message);
      return;
    }
    setSelling(false);
    setQty("1");
    setMsg("Venta registrada.");
    onChange();
  }

  useEffect(() => {
    setStock(String(variant.stock));
  }, [variant.stock]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-12 font-semibold">{variant.size}</span>
      <input
        className={`${inputCls} w-20`}
        type="number"
        min={0}
        value={stock}
        onChange={(e) => setStock(e.target.value)}
        aria-label={`Stock talla ${variant.size}`}
      />
      <button className={btnCls} onClick={saveStock}>
        Guardar stock
      </button>
      <button
        className="border border-[#1f7a4d] px-3 py-2 text-sm font-bold text-[#1f7a4d]"
        onClick={() => setSelling(!selling)}
      >
        Vender
      </button>
      {msg && <span className="text-sm text-neutral-600">{msg}</span>}

      {selling && (
        <div className="flex w-full flex-wrap items-center gap-2 bg-neutral-200 p-3">
          <input
            className={`${inputCls} w-20`}
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-label="Cantidad"
          />
          <input
            className={`${inputCls} w-32`}
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            aria-label="Precio unitario"
          />
          <select
            className={inputCls}
            value={payment}
            onChange={(e) => setPayment(e.target.value)}
          >
            <option value="efectivo">Efectivo</option>
            <option value="transferencia">Transferencia</option>
            <option value="otro">Otro</option>
          </select>
          <button className="bg-[#1f7a4d] px-3 py-2 text-sm font-bold text-white" onClick={sell}>
            Registrar venta
          </button>
        </div>
      )}
    </div>
  );
}
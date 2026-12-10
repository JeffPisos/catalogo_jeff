"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import UploadProduct from "@/components/admin/UploadProduct";
import EditProducts from "@/components/admin/EditProducts";
import Inventory from "@/components/admin/Inventory";
import Accounting from "@/components/admin/Accounting";

const TABS = ["Inventario", "Subir producto", "Editar productos", "Contabilidad"] as const;
type Tab = (typeof TABS)[number];

// Cubre toda la pantalla para no heredar el estilo oscuro de la tienda
const shell = "fixed inset-0 z-[80] overflow-y-auto bg-[#eef0f4] text-[#10122b]";

export default function AdminPage() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <div className={`${shell} p-8`}>Cargando…</div>;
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
    if (error) {
      setError(
        error.message === "Invalid login credentials"
          ? "Correo o contraseña incorrectos."
          : error.message === "Email not confirmed"
          ? "Falta confirmar este usuario en Supabase (Authentication, Users)."
          : error.message
      );
    }
    setLoading(false);
  }

  const input = "rounded-xl border-2 border-transparent bg-white px-4 py-3 outline-none focus:border-[#2b3bff]";

  return (
    <div className={shell}>
      <main className="mx-auto max-w-sm px-5 pt-28">
        <p className="text-4xl font-extrabold tracking-tight">Perzho</p>
        <p className="mt-1 text-black/60">Panel de administración</p>
        <form onSubmit={submit} className="mt-8 flex flex-col gap-3">
          <input className={input} type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className={input} type="password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error && <p className="text-sm font-medium text-[#c2330a]">{error}</p>}
          <button disabled={loading} className="rounded-full bg-[#10122b] px-6 py-3.5 font-semibold text-white disabled:opacity-50">
            {loading ? "Entrando…" : "Entrar"}
          </button>
        </form>
      </main>
    </div>
  );
}

function Panel() {
  const [tab, setTab] = useState<Tab>("Inventario");

  return (
    <div className={shell}>
      <div className="sticky top-0 z-10 border-b border-black/5 bg-[#eef0f4]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 pt-4">
          <p className="text-xl font-extrabold tracking-tight">Perzho</p>
          <div className="flex items-center gap-2">
            <a href="/" target="_blank" className="rounded-full px-3 py-1.5 text-sm font-semibold text-black/60 hover:text-black">
              Ver tienda
            </a>
            <button onClick={() => supabase.auth.signOut()} className="rounded-full bg-black/[0.07] px-4 py-1.5 text-sm font-semibold hover:bg-black/10">
              Salir
            </button>
          </div>
        </div>
        <div className="no-scrollbar mx-auto flex max-w-5xl gap-1 overflow-x-auto px-5 pt-3">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={`shrink-0 border-b-[3px] px-3 pb-2.5 text-sm font-semibold transition-colors ${
                tab === t ? "border-[#2b3bff] text-[#10122b]" : "border-transparent text-black/50 hover:text-black"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-5xl px-5 pb-24 pt-8">
        {tab === "Inventario" && <Inventory />}
        {tab === "Subir producto" && <UploadProduct />}
        {tab === "Editar productos" && <EditProducts />}
        {tab === "Contabilidad" && <Accounting />}
      </main>
    </div>
  );
}
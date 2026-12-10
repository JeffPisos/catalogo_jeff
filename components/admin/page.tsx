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
           <div
        className="sticky top-14 z-30 border-b-2 border-[#111] bg-[#f4f1ea] transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ transform: hidden ? "translateY(calc(-100% - 3.5rem))" : "none" }}
      >
        <div aria-hidden className="hazard h-1.5" />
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
                <span aria-hidden className="h-4 w-px bg-[#111]/30" />
                <Line active={sub === null} onClick={() => setSub(null)}>Todos los tipos</Line>
                {subcategories.map((s) => (
                  <Line key={s} active={sub === s} onClick={() => setSub(s)}>{s}</Line>
                ))}
              </div>
            )}
          </div>
        </div>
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
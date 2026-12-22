"use client";

import { useEffect, useState, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import UploadProduct from "@/components/admin/UploadProduct";
import EditProducts from "@/components/admin/EditProducts";
import Inventory from "@/components/admin/Inventory";
import PriceToggle from "@/components/admin/PriceToggle";
import Accounting from "@/components/admin/Accounting";

const TABS = [
  { id: "Inventario", short: "Inventario", icon: "M3 7l9-4 9 4-9 4-9-4z M3 7v10l9 4 9-4V7 M12 11v10" },
  { id: "Subir producto", short: "Subir", icon: "M12 3a9 9 0 100 18 9 9 0 000-18z M12 8v8 M8 12h8" },
  { id: "Editar productos", short: "Editar", icon: "M4 20h4L19 9l-4-4L4 16v4z M13.5 6.5l4 4" },
  { id: "Contabilidad", short: "Contabilidad", icon: "M5 20V10 M12 20V4 M19 20v-7" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const shell = "admin isolate fixed inset-0 z-[80] overflow-y-auto bg-[#f5f5f7] text-[#1d1d1f]";

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export default function AdminPage() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <div className={`${shell} p-8 text-[#6e6e73]`}>Cargando…</div>;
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

  const input = "w-full bg-transparent px-4 py-3.5 text-base outline-none placeholder:text-[#8e8e93]";

  return (
    <div className={shell}>
      <main className="mx-auto max-w-sm px-5 pt-24 text-center">
        <p className="text-[40px] font-bold tracking-tight">Perzho</p>
        <p className="mt-1 text-[#6e6e73]">Inicia sesión para administrar la tienda</p>
        <form onSubmit={submit} className="mt-8 text-left">
          <div className="overflow-hidden rounded-[14px] bg-white">
            <input className={`${input} border-b border-black/10`} type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <input className={input} type="password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
          </div>
          {error && <p className="mt-3 text-sm font-medium text-[#d70015]">{error}</p>}
          <button disabled={loading} className="mt-5 w-full rounded-[14px] bg-[#0071e3] py-3.5 text-base font-semibold text-white transition-opacity disabled:opacity-50">
            {loading ? "Entrando…" : "Entrar"}
          </button>
        </form>
      </main>
    </div>
  );
}

function Panel() {
  const [tab, setTab] = useState<Tab>("Inventario");
  useEffect(() => {
    const ir = () => setTab("Editar productos");
    window.addEventListener("editar-producto", ir);
    return () => window.removeEventListener("editar-producto", ir);
  }, []);
  const shellRef = useRef<HTMLDivElement>(null);

  function go(id: Tab) {
    setTab(id);
    shellRef.current?.scrollTo({ top: 0 });
  }

  return (
    <div ref={shellRef} className={shell}>
      <header className="border-b border-black/10 bg-[#f5f5f7] sm:sticky sm:top-0 sm:z-20">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-5">
          <p className="text-[17px] font-semibold tracking-tight">Perzho</p>

          <nav className="hidden rounded-[10px] bg-black/[0.06] p-0.5 sm:flex" aria-label="Secciones">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => go(t.id)}
                aria-current={tab === t.id}
                className={`rounded-lg px-4 py-1.5 text-[14px] font-medium transition-all ${
                  tab === t.id ? "bg-white shadow-sm" : "text-[#6e6e73] hover:text-[#1d1d1f]"
                }`}
              >
                {t.id}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-4 text-[15px]">
            <a href="/" className="text-[#0071e3]">Ver tienda</a>
            <button onClick={() => supabase.auth.signOut()} className="text-[#0071e3]">Salir</button>
          </div>
        </div>
      </header>

      <div className="sticky top-0 z-20 border-b border-black/10 bg-[#f5f5f7] px-5 py-2.5 sm:hidden">
        <nav aria-label="Secciones" className="grid grid-cols-4 rounded-[10px] bg-black/[0.06] p-0.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => go(t.id)}
              aria-current={tab === t.id}
              className={`rounded-lg py-1.5 text-[12px] font-medium transition-all ${
                tab === t.id ? "bg-white shadow-sm" : "text-[#6e6e73]"
              }`}
            >
              {t.short}
            </button>
          ))}
        </nav>
      </div>

      <main className="mx-auto max-w-5xl px-5 pb-16 pt-6">
        <h1 className="mb-6 text-[32px] font-bold leading-tight tracking-tight sm:text-[40px]">{tab}</h1>
        <PriceToggle />
        {tab === "Inventario" && <Inventory />}
        {tab === "Subir producto" && <UploadProduct />}
        {tab === "Editar productos" && <EditProducts />}
        {tab === "Contabilidad" && <Accounting />}
      </main>
    </div>
  );
}
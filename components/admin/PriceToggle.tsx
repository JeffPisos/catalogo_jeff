"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useShowPrices } from "@/lib/precios";

export default function PriceToggle() {
  const saved = useShowPrices();
  const [local, setLocal] = useState<boolean | null>(null);
  const show = local ?? saved;
  if (show === null) return null;
  async function toggle() {
    const { data, error } = await supabase.from("store_settings").update({ show_prices: !show }).eq("id", 1).select();
    if (error || !data?.length) return window.alert("No se pudo cambiar. Revisa que ejecutaste el SQL.");
    setLocal(!show);
  }
  return (
    <button onClick={toggle} className="mb-4 rounded-full bg-[#0071e3] px-5 py-2.5 text-sm font-semibold text-white">
      {show ? "Ocultar precios en la tienda" : "Mostrar precios en la tienda"}
    </button>
  );
}
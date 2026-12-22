"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// null mientras carga, para que un precio oculto no alcance a verse
export function useShowPrices() {
  const [show, setShow] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.from("store_settings").select("show_prices").eq("id", 1).maybeSingle()
      .then(({ data }) => setShow(data?.show_prices ?? true));
  }, []);
  return show;
}
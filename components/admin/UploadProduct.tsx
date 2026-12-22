"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { cop, num, sizesFor, uploadPhoto, field, labelCls, btnDark, friendlyError, ck, type Category } from "./shared";

const MAX_PHOTOS = 6;
type Mode = "disponible" | "por_llegar";

export default function UploadProduct() {
  const [mode, setMode] = useState<Mode>("disponible");
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [gender, setGender] = useState<"hombre" | "mujer" | "unisex">("hombre");
  const [cost, setCost] = useState("");
  const [price, setPrice] = useState("");
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const coming = mode === "por_llegar";

  useEffect(() => {
    supabase
      .from("categories")
      .select("id, name")
      .order("sort_order")
      .then(({ data }) => {
        setCategories(data ?? []);
        if (data?.[0]) pickCategory(String(data[0].id), data);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const category = categories.find((c) => String(c.id) === categoryId);
  const available = category ? sizesFor(category.name) : [];

  function pickCategory(id: string, list = categories) {
    setCategoryId(id);
    const c = list.find((x) => String(x.id) === id);
    setSizes(c && sizesFor(c.name)[0] === "Única" ? { Única: "1" } : {});
  }

  function toggleSize(s: string) {
    setSizes((prev) => {
      const next = { ...prev };
      if (s in next) delete next[s];
      else next[s] = "1";
      return next;
    });
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    setFiles((prev) => [...prev, ...Array.from(list)].slice(0, MAX_PHOTOS));
  }
  const removeFile = (k: number) => setFiles((prev) => prev.filter((_, j) => j !== k));
  const makeCover = (k: number) => setFiles((prev) => [prev[k], ...prev.filter((_, j) => j !== k)]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!categoryId) return setMsg({ ok: false, text: "Elige una categoría." });
    if (Object.keys(sizes).length === 0) return setMsg({ ok: false, text: "Elige al menos una talla." });
    if (coming) {
      if (files.length === 0) return setMsg({ ok: false, text: "Agrega al menos una foto." });
    } else {
      if (!name.trim()) return setMsg({ ok: false, text: "Falta el nombre." });
      if (num(price) <= 0) return setMsg({ ok: false, text: "Falta el precio de venta." });
    }

    setSaving(true);
    try {
      const urls: string[] = [];
      for (const file of files) urls.push(await uploadPhoto(file));

      const { data: product, error } = await supabase
        .from("products")
        .insert({
          name: coming ? name.trim() || "Nuevo ingreso" : name.trim(),
          description: coming ? null : description.trim() || null,
          category_id: Number(categoryId),
          subcategory: coming ? null : subcategory.trim() || null,
          gender,
          price: coming ? 0 : num(price),
          cost: coming ? 0 : num(cost),
          image_url: urls[0] ?? null,
          coming_soon: coming,
          expected_sizes: coming ? Object.keys(sizes) : [],
        })
        .select("id")
        .single();
      if (error) throw error;

      if (!coming) {
        const v = await supabase.from("variants").insert(
          Object.entries(sizes).map(([size, stock]) => ({
            product_id: product.id,
            size,
            stock: parseInt(stock, 10) || 0,
          }))
        );
        if (v.error) {
          await supabase.from("products").delete().eq("id", product.id);
          throw v.error;
        }
      }

      if (urls.length > 1) {
        ck(
          await supabase
            .from("product_images")
            .insert(urls.slice(1).map((url, k) => ({ product_id: product.id, url, position: k + 1 })))
        );
      }

      setName("");
      setDescription("");
      setSubcategory("");
      setCost("");
      setPrice("");
      setFiles([]);
      pickCategory(categoryId);
      setMsg({
        ok: true,
        text: coming
          ? "Guardado en \"Por llegar\". En la tienda aparece en unos 30 segundos."
          : "Producto publicado. En el catálogo aparece en unos 30 segundos.",
      });
    } catch (err) {
      setMsg({ ok: false, text: friendlyError(err) });
    }
    setSaving(false);
  }

  const profit = num(price) - num(cost);

  return (
    <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
      <div className="grid grid-cols-2 rounded-[10px] bg-black/[0.06] p-0.5 sm:col-span-2">
        {(
          [
            ["disponible", "Disponible ahora"],
            ["por_llegar", "Por llegar"],
          ] as const
        ).map(([v, l]) => (
          <button
            type="button"
            key={v}
            onClick={() => setMode(v)}
            aria-pressed={mode === v}
            className={`rounded-lg py-2 text-[14px] font-medium transition-all ${
              mode === v ? "bg-white shadow-sm" : "text-[#6e6e73]"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {coming && (
        <p className="rounded-xl bg-[#e8f1fd] px-4 py-3 text-sm text-[#0a4a99] sm:col-span-2">
          Solo foto y tallas. No lleva precio. En la tienda aparece en la sección &quot;Por llegar&quot; y
          cuando llegue la mercancía la pasas a disponible desde &quot;Editar productos&quot;.
        </p>
      )}

      <div className="sm:col-span-2">
        <label className={labelCls}>Fotos (hasta {MAX_PHOTOS}, la primera es la portada)</label>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {previews.map((src, k) => (
            <div key={src} className="relative aspect-square overflow-hidden rounded-2xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Foto ${k + 1}`} className="h-full w-full object-cover" />
              {k === 0 ? (
                <span className="absolute left-1 top-1 rounded-full bg-[#10122b] px-2 py-0.5 text-[10px] font-bold text-white">
                  Portada
                </span>
              ) : (
                <button type="button" onClick={() => makeCover(k)} className="absolute left-1 top-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold">
                  Hacer portada
                </button>
              )}
              <button type="button" onClick={() => removeFile(k)} aria-label={`Quitar foto ${k + 1}`} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-xs text-white">
                x
              </button>
            </div>
          ))}
          {files.length < MAX_PHOTOS && (
            <label className="grid aspect-square cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-black/20 bg-white p-2 text-center text-xs text-black/50 hover:border-[#2b3bff]">
              + Agregar fotos
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            </label>
          )}
        </div>
        <p className="mt-2 text-sm text-black/55">Se recortan a cuadrado desde el centro, así que deja el producto bien centrado.</p>
      </div>

      <div>
        <label className={labelCls}>{coming ? "Nombre (opcional)" : "Nombre"}</label>
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label className={labelCls}>Categoría</label>
        <select className={field} value={categoryId} onChange={(e) => pickCategory(e.target.value)}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {!coming && (
        <div>
          <label className={labelCls}>Tipo (Hoodie, Tenis, Gorra…)</label>
          <input className={field} list="tipos" value={subcategory} onChange={(e) => setSubcategory(e.target.value)} />
          <datalist id="tipos">
            {["Camisa", "Hoodie", "Jacket", "Crewneck", "Pants", "Shorts", "Tenis", "Bolso", "Gorra"].map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
      )}
      <div>
        <label className={labelCls}>Género</label>
        <div className="grid grid-cols-3 gap-2">
          {(["hombre", "mujer", "unisex"] as const).map((g) => (
            <button type="button" key={g} onClick={() => setGender(g)} aria-pressed={gender === g}
              className={`rounded-xl py-3 text-sm font-semibold capitalize ${gender === g ? "bg-[#10122b] text-white" : "bg-white"}`}>
              {g}
            </button>
          ))}
        </div>
      </div>

      {!coming && (
        <>
          <div className="sm:col-span-2">
            <label className={labelCls}>Descripción corta</label>
            <textarea className={field} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Lo que costó (COP)</label>
            <input className={field} inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Precio de venta (COP)</label>
            <input className={field} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          {num(price) > 0 && (
            <p className="text-sm font-semibold sm:col-span-2">
              Ganancia por unidad:{" "}
              <span className={profit >= 0 ? "text-[#0b7a4d]" : "text-[#c2330a]"}>{cop.format(profit)}</span>
            </p>
          )}
        </>
      )}

      <div className="sm:col-span-2">
        <label className={labelCls}>{coming ? "Tallas que llegan" : "Tallas y cantidad"}</label>
        <div className="flex flex-wrap gap-2">
          {available.map((s) => {
            const active = s in sizes;
            return (
              <div key={s} className="flex items-center gap-1">
                <button type="button" onClick={() => toggleSize(s)} aria-pressed={active}
                  className={`h-11 min-w-11 rounded-xl px-3 text-sm font-semibold transition-all ${
                    active ? "bg-[#10122b] text-white" : "bg-white hover:bg-black/5"
                  }`}>
                  {s}
                </button>
                {active && !coming && (
                  <input type="number" min={0} value={sizes[s]} aria-label={`Cantidad talla ${s}`}
                    onChange={(e) => setSizes((p) => ({ ...p, [s]: e.target.value }))}
                    className="h-11 w-14 rounded-xl bg-[#ffd23f] text-center font-semibold outline-none" />
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-black/55">
          {coming
            ? "Marca las tallas que van a llegar."
            : "Marca las tallas que tienes. El número azul es la cantidad (casi siempre 1)."}
        </p>
      </div>

      {msg && (
        <p className={`text-sm font-semibold sm:col-span-2 ${msg.ok ? "text-[#0b7a4d]" : "text-[#c2330a]"}`}>{msg.text}</p>
      )}

      <button disabled={saving} className={`${btnDark} w-full py-3.5 text-base sm:col-span-2`}>
        {saving ? "Guardando…" : coming ? "Guardar en \"Por llegar\"" : "Publicar producto"}
      </button>
    </form>
  );
}
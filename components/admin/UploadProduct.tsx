"use client";

import { FichaCampos, fichaVacia, guardarFicha, valores, type Ficha } from "@/components/admin/Ficha";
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
  const [isNew, setIsNew] = useState<boolean | null>(null);
  const [hasBox, setHasBox] = useState<boolean | null>(null);
  const [ficha, setFicha] = useState<Ficha>(fichaVacia);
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
      if (!Number(ficha.d.venta?.replace(/\D/g, ""))) return setMsg({ ok: false, text: "Falta el precio de venta." });
    }

    setSaving(true);
    try {
      const v0 = valores(ficha);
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
          is_new: isNew,
          has_box: hasBox,
          price: coming ? 0 : v0.price,
          cost: v0.cost,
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

      await guardarFicha(product.id, name.trim() || "Nuevo ingreso", ficha);

      setFicha(fichaVacia());
      setName("");
      setDescription("");
      setSubcategory("");
      setIsNew(null);
      setHasBox(null);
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


  return (
    <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
      <button type="button" aria-pressed={coming} onClick={() => setMode(coming ? "disponible" : "por_llegar")}
        className={`rounded-xl py-3 text-sm font-semibold sm:col-span-2 ${coming ? "bg-[#10122b] text-white" : "bg-white"}`}>
        {coming ? "✓ Está por llegar (tocar para quitar)" : "Marcar como por llegar"}
      </button>

      {coming && (
        <p className="rounded-xl bg-[#e8f1fd] px-4 py-3 text-sm text-[#0a4a99] sm:col-span-2">
          Basta con foto, talla y género. En la tienda aparece en &quot;Por llegar y vendidos&quot; y
          cuando llegue la mercancía la pasas a disponible desde &quot;Editar productos&quot;.
        </p>
      )}

      <div className="sm:col-span-2">
        <label className={labelCls}>Fotos (hasta {MAX_PHOTOS}, la primera es la portada)</label>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {previews.map((src, k) => (
            <div key={src} className="relative aspect-square overflow-hidden rounded-2xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Foto ${k + 1}`} className="h-full w-full object-contain" />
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
        <p className="mt-2 text-sm text-black/55">Se suben tal como están, sin recortar ni comprimir.</p>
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

          <div>
            <label className={labelCls}>Estado</label>
            <div className="grid grid-cols-2 gap-2">
              {([[true, "Nuevo"], [false, "Usado"]] as const).map(([v, t]) => (
                <button type="button" key={t} onClick={() => setIsNew(isNew === v ? null : v)} aria-pressed={isNew === v}
                  className={`rounded-xl py-3 text-sm font-semibold ${isNew === v ? "bg-[#10122b] text-white" : "bg-white"}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelCls}>Caja</label>
            <div className="grid grid-cols-2 gap-2">
              {([[true, "Con caja"], [false, "Sin caja"]] as const).map(([v, t]) => (
                <button type="button" key={t} onClick={() => setHasBox(hasBox === v ? null : v)} aria-pressed={hasBox === v}
                  className={`rounded-xl py-3 text-sm font-semibold ${hasBox === v ? "bg-[#10122b] text-white" : "bg-white"}`}>
                  {t}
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

      <div className="sm:col-span-2">
        {coming ? (
          <details>
            <summary className="cursor-pointer text-sm font-semibold">Datos de compra (opcional)</summary>
            <FichaCampos f={ficha} setF={setFicha} coming />
          </details>
        ) : (
          <FichaCampos f={ficha} setF={setFicha} coming={false} />
        )}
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
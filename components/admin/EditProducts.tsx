"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  PRODUCT_SELECT, cop, num, sizeRank, sizesFor, card, field, btnDark, btnLight, labelCls,
  uploadPhoto, removeStoredPhoto, friendlyError, ck, type AdminProduct, type Category, type Variant,
} from "./shared";

const MAX_PHOTOS = 8;
type Msg = { ok: boolean; text: string } | null;

export default function EditProducts() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [p, c] = await Promise.all([
      supabase.from("products").select(PRODUCT_SELECT).order("created_at", { ascending: false }),
      supabase.from("categories").select("id, name").order("sort_order"),
    ]);
    if (p.error || c.error) setError((p.error ?? c.error)!.message);
    setProducts((p.data ?? []) as unknown as AdminProduct[]);
    setCategories(c.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="text-black/60">Cargando productos…</p>;

  const list = products.filter((p) => `${p.name} ${p.subcategory ?? ""}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      {error && <p className="mb-4 text-sm font-semibold text-[#c2330a]">{error}</p>}
      <input className={`${field} bg-white sm:max-w-sm`} placeholder="Buscar producto" value={q} onChange={(e) => setQ(e.target.value)} />

      <div className="mt-5 flex flex-col gap-3">
        {list.length === 0 && <p className="text-black/55">No se encontraron productos.</p>}
        {list.map((p) => {
          const stock = p.variants.reduce((s, v) => s + v.stock, 0);
          const open = openId === p.id;
          return (
            <div key={p.id} className="overflow-hidden rounded-2xl bg-white">
              <button onClick={() => setOpenId(open ? null : p.id)} aria-expanded={open} className="flex w-full items-center gap-3 p-3 text-left">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#e4e6ec]">
                  {p.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image_url} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{p.name}</p>
                  <p className="text-sm text-black/60">
                    {p.coming_soon ? "Por llegar" : <>{cop.format(p.price)}, {stock} {stock === 1 ? "pieza" : "piezas"}</>}
                    {!p.active && <span className="ml-2 rounded-full bg-[#ffe3a3] px-2 py-0.5 text-xs font-bold text-[#6b4500]">Oculto</span>}
                  </p>
                </div>
                <span className="text-xl text-black/40">{open ? "−" : "+"}</span>
              </button>
              {open && <ProductEditor product={p} categories={categories} onChange={load} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProductEditor({ product, categories, onChange }: { product: AdminProduct; categories: Category[]; onChange: () => void }) {
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description ?? "");
  const [catId, setCatId] = useState(String(product.category_id ?? ""));
  const [sub, setSub] = useState(product.subcategory ?? "");
  const [gender, setGender] = useState(product.gender ?? "unisex");
  const [price, setPrice] = useState(String(product.price));
  const [cost, setCost] = useState(String(product.cost ?? 0));
  const [active, setActive] = useState(product.active);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  const extras = [...product.product_images].sort((a, b) => a.position - b.position);
  const photos = [
    ...(product.image_url ? [{ url: product.image_url, id: null as string | null }] : []),
    ...extras.map((x) => ({ url: x.url, id: x.id as string | null })),
  ];
  const category = categories.find((c) => String(c.id) === catId);

  async function run(fn: () => Promise<void>, ok?: string) {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      if (ok) setMsg({ ok: true, text: ok });
      onChange();
    } catch (e) {
      setMsg({ ok: false, text: friendlyError(e) });
    }
    setBusy(false);
  }

  const saveData = () =>
    run(async () => {
      if (!name.trim() || num(price) <= 0) throw new Error("Revisa el nombre y el precio.");
      ck(
        await supabase
          .from("products")
          .update({
            name: name.trim(),
            description: description.trim() || null,
            category_id: catId ? Number(catId) : null,
            subcategory: sub.trim() || null,
            gender,
            price: num(price),
            cost: num(cost),
            active,
          })
          .eq("id", product.id)
      );
    }, "Cambios guardados.");

  const addPhotos = (list: FileList | null) =>
    run(async () => {
      if (!list) return;
      let hasCover = !!product.image_url;
      let pos = extras.reduce((m, x) => Math.max(m, x.position), 0);
      for (const file of Array.from(list).slice(0, Math.max(0, MAX_PHOTOS - photos.length))) {
        const url = await uploadPhoto(file);
        if (!hasCover) {
          ck(await supabase.from("products").update({ image_url: url }).eq("id", product.id));
          hasCover = true;
        } else {
          pos += 1;
          ck(await supabase.from("product_images").insert({ product_id: product.id, url, position: pos }));
        }
      }
    }, "Fotos agregadas.");

  const removePhoto = (k: number) =>
    run(async () => {
      const ph = photos[k];
      if (ph.id) {
        ck(await supabase.from("product_images").delete().eq("id", ph.id));
      } else if (extras.length > 0) {
        ck(await supabase.from("products").update({ image_url: extras[0].url }).eq("id", product.id));
        ck(await supabase.from("product_images").delete().eq("id", extras[0].id));
      } else {
        ck(await supabase.from("products").update({ image_url: null }).eq("id", product.id));
      }
      await removeStoredPhoto(ph.url);
    });

  const makeCover = (k: number) =>
    run(async () => {
      const ph = photos[k];
      if (!ph.id) return;
      const old = product.image_url;
      ck(await supabase.from("products").update({ image_url: ph.url }).eq("id", product.id));
      if (old) ck(await supabase.from("product_images").update({ url: old }).eq("id", ph.id));
      else ck(await supabase.from("product_images").delete().eq("id", ph.id));
    });

  const deleteProduct = () => {
    if (!confirm(`¿Eliminar "${product.name}"? Esto no se puede deshacer.`)) return;
    run(async () => {
      ck(await supabase.from("products").delete().eq("id", product.id));
    });
  };

  const profit = num(price) - num(cost);
  const variants = [...product.variants].sort((a, b) => sizeRank(a.size) - sizeRank(b.size));

  return (
    <div className="grid gap-8 border-t border-black/5 p-4 sm:p-5">
      <section>
        <h3 className="mb-3 font-extrabold">Datos del producto</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Nombre</label>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Categoría</label>
            <select className={field} value={catId} onChange={(e) => setCatId(e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Tipo</label>
            <input className={field} value={sub} onChange={(e) => setSub(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Género</label>
            <div className="grid grid-cols-3 gap-2">
              {(["hombre", "mujer", "unisex"] as const).map((g) => (
                <button type="button" key={g} onClick={() => setGender(g)} aria-pressed={gender === g}
                  className={`rounded-xl py-2.5 text-sm font-semibold capitalize ${gender === g ? "bg-[#10122b] text-white" : "bg-[#f3f4f7]"}`}>
                  {g}
                </button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Descripción</label>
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
          <p className="text-sm font-semibold sm:col-span-2">
            Ganancia por unidad:{" "}
            <span className={profit >= 0 ? "text-[#0b7a4d]" : "text-[#c2330a]"}>{cop.format(profit)}</span>
          </p>
          <label className="flex items-center gap-3 text-sm font-semibold sm:col-span-2">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-5 w-5 accent-[#2b3bff]" />
            Visible en el catálogo
          </label>
        </div>
        <button disabled={busy} onClick={saveData} className={`${btnDark} mt-4`}>Guardar cambios</button>
      </section>

      <section>
        <h3 className="mb-3 font-extrabold">Fotos ({photos.length} de {MAX_PHOTOS})</h3>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {photos.map((ph, k) => (
            <div key={ph.url} className="relative aspect-square overflow-hidden rounded-xl bg-[#e4e6ec]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ph.url} alt={`Foto ${k + 1}`} className="h-full w-full object-cover" />
              {k === 0 ? (
                <span className="absolute left-1 top-1 rounded-full bg-[#10122b] px-2 py-0.5 text-[10px] font-bold text-white">Portada</span>
              ) : (
                <button disabled={busy} onClick={() => makeCover(k)} className="absolute left-1 top-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold">
                  Hacer portada
                </button>
              )}
              <button disabled={busy} onClick={() => removePhoto(k)} aria-label={`Quitar foto ${k + 1}`}
                className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-xs text-white">
                x
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-black/20 p-2 text-center text-xs text-black/55 hover:border-[#2b3bff]">
              + Agregar fotos
              <input type="file" accept="image/*" multiple className="hidden" disabled={busy}
                onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
            </label>
          )}
        </div>
      </section>
      
      {product.coming_soon ? (
  <Arrived product={product} busy={busy} run={run} />
) : (
      <section>
        <h3 className="mb-3 font-extrabold">Tallas, stock y ventas</h3>
        <div className="flex flex-col gap-3">
          {variants.map((v) => (
            <VariantRow key={v.id} product={product} variant={v} busy={busy} run={run} />
          ))}
          {variants.length === 0 && <p className="text-sm text-black/55">Este producto no tiene tallas todavía.</p>}
        </div>
        <AddSize product={product} categoryName={category?.name ?? ""} busy={busy} run={run} />
      </section>
      )}

      {msg && <p className={`text-sm font-semibold ${msg.ok ? "text-[#0b7a4d]" : "text-[#c2330a]"}`}>{msg.text}</p>}

      <div className="border-t border-black/5 pt-4">
        <button disabled={busy} onClick={deleteProduct} className="text-sm font-semibold text-[#c2330a] hover:underline">
          Eliminar producto
        </button>
      </div>
    </div>
  );
}

type Run = (fn: () => Promise<void>, ok?: string) => Promise<void>;

function VariantRow({ product, variant, busy, run }: { product: AdminProduct; variant: Variant; busy: boolean; run: Run }) {
  const [stock, setStock] = useState(String(variant.stock));
  const [selling, setSelling] = useState(false);
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState(String(product.price));
  const [pay, setPay] = useState("efectivo");

  useEffect(() => {
    setStock(String(variant.stock));
  }, [variant.stock]);

  const changed = stock !== String(variant.stock);

  const saveStock = () =>
    run(async () => {
      const n = parseInt(stock, 10);
      if (isNaN(n) || n < 0) throw new Error("Stock inválido.");
      ck(await supabase.from("variants").update({ stock: n }).eq("id", variant.id));
    }, "Stock guardado.");

  const sell = () =>
    run(async () => {
      const q = parseInt(qty, 10);
      if (isNaN(q) || q < 1) throw new Error("Revisa la cantidad.");
      ck(
        await supabase.from("sales").insert({
          variant_id: variant.id,
          quantity: q,
          unit_price: num(price),
          unit_cost: product.cost ?? 0,
          payment_method: pay,
        })
      );
      setSelling(false);
      setQty("1");
    }, "Venta registrada. El stock bajó solo.");

  const remove = () => {
    if (!confirm(`¿Quitar la talla ${variant.size}?`)) return;
    run(async () => {
      ck(await supabase.from("variants").delete().eq("id", variant.id));
    });
  };

  return (
    <div className="rounded-xl bg-[#f3f4f7] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-12 font-extrabold">{variant.size}</span>
        <input type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} aria-label={`Stock talla ${variant.size}`}
          className="w-20 rounded-lg border-2 border-transparent bg-white px-3 py-2 outline-none focus:border-[#2b3bff]" />
        {changed && <button disabled={busy} onClick={saveStock} className={btnDark}>Guardar</button>}
        <button disabled={busy || variant.stock === 0} onClick={() => setSelling((s) => !s)} aria-expanded={selling}
          className="rounded-full border-2 border-[#0b7a4d] px-4 py-2 text-sm font-semibold text-[#0b7a4d] disabled:opacity-30">
          Vendido
        </button>
        <button disabled={busy} onClick={remove} className="ml-auto text-sm font-semibold text-black/45 hover:text-[#c2330a]">
          Quitar
        </button>
      </div>
      {selling && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Cantidad</label>
            <input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} className={`${field} bg-white`} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Precio de venta (c/u)</label>
            <input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className={`${field} bg-white`} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Pago</label>
            <select value={pay} onChange={(e) => setPay(e.target.value)} className={`${field} bg-white`}>
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="otro">Otro</option>
            </select>
          </div>
          <div className="flex items-end">
            <button disabled={busy} onClick={sell} className={`${btnDark} w-full`}>Registrar venta</button>
          </div>
        </div>
      )}
    </div>
  );
}

function AddSize({ product, categoryName, busy, run }: { product: AdminProduct; categoryName: string; busy: boolean; run: Run }) {
  const options = sizesFor(categoryName).filter((s) => !product.variants.some((v) => v.size === s));
  const [size, setSize] = useState("");
  const [stock, setStock] = useState("1");

  if (options.length === 0) return null;
  const chosen = options.includes(size) ? size : options[0];

  return (
    <div className="mt-4 flex flex-wrap items-end gap-2">
      <div>
        <label className="mb-1 block text-xs font-semibold">Talla nueva</label>
        <select value={chosen} onChange={(e) => setSize(e.target.value)} className="rounded-lg border-2 border-transparent bg-[#f3f4f7] px-3 py-2.5 outline-none focus:border-[#2b3bff]">
          {options.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold">Cantidad</label>
        <input type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} className="w-20 rounded-lg border-2 border-transparent bg-[#f3f4f7] px-3 py-2.5 outline-none focus:border-[#2b3bff]" />
      </div>
      <button
        disabled={busy}
        className={btnLight}
        onClick={() =>
          run(async () => {
            ck(await supabase.from("variants").insert({ product_id: product.id, size: chosen, stock: parseInt(stock, 10) || 0 }));
            setSize("");
          }, `Talla ${chosen} agregada.`)
        }
      >
        Agregar talla
      </button>
    </div>
  );
}
function Arrived({ product, busy, run }: { product: AdminProduct; busy: boolean; run: Run }) {
  const sizes = product.expected_sizes ?? [];
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [qty, setQty] = useState<Record<string, string>>(Object.fromEntries(sizes.map((s) => [s, "1"])));

  const publish = () =>
    run(async () => {
      if (num(price) <= 0) throw new Error("Falta el precio de venta.");
      if (sizes.length === 0) throw new Error("Esta pieza no tiene tallas. Agrégalas borrando y subiéndola otra vez.");
      ck(
        await supabase.from("variants").insert(
          sizes.map((size) => ({ product_id: product.id, size, stock: parseInt(qty[size], 10) || 0 }))
        )
      );
      ck(
        await supabase
          .from("products")
          .update({ price: num(price), cost: num(cost), coming_soon: false, expected_sizes: [] })
          .eq("id", product.id)
      );
    }, "Listo: la pieza ya está disponible en el catálogo.");

  return (
    <section className="rounded-2xl bg-[#e8f1fd] p-4">
      <h3 className="font-extrabold">Esta pieza está por llegar</h3>
      <p className="mt-1 text-sm text-[#6e6e73]">Cuando llegue, completa estos datos y publícala.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Precio de venta (COP)</label>
          <input className={`${field} bg-white`} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Lo que costó (COP)</label>
          <input className={`${field} bg-white`} inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value)} />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {sizes.map((s) => (
          <div key={s} className="flex items-center gap-2">
            <span className="font-bold">{s}</span>
            <input type="number" min={0} value={qty[s] ?? "1"} aria-label={`Cantidad talla ${s}`}
              onChange={(e) => setQty((p) => ({ ...p, [s]: e.target.value }))}
              className="h-10 w-16 rounded-lg bg-white text-center font-semibold outline-none" />
          </div>
        ))}
      </div>
      <button disabled={busy} onClick={publish} className={`${btnDark} mt-5`}>Ya llegó, publicar</button>
    </section>
  );
}
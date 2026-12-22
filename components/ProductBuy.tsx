"use client";

import { useEffect, useState } from "react";
import { kindOf } from "@/components/Art";
import { useShowPrices } from "@/lib/precios";
import GuiaTallas from "@/components/GuiaTallas";

type Variant = { id: string; size: string; stock: number };

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
function sizeRank(size: string) {
  const i = SIZE_ORDER.indexOf(size.toUpperCase());
  if (i >= 0) return i;
  const n = parseFloat(size);
  return isNaN(n) ? 1000 : 100 + n;
}

// Formato fijo de pesos ($320.000): igual en servidor y navegador (evita errores de hidratación)
const cop = {
  format: (n: number) => "$" + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "."),
};

export default function ProductBuy({
  id,
  name,
  price,
  variants,
  whatsapp,
  genero,
  descripcion,
}: {
  id: string;
  name: string;
  price: number;
  variants: Variant[];
  whatsapp: string;
  genero?: string | null;
  descripcion?: string | null;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setLink(window.location.href);
  }, [id]);

  const sorted = [...(variants ?? [])].sort((a, b) => sizeRank(a.size) - sizeRank(b.size));
  const available = sorted.filter((v) => v.stock > 0);
  const needsSize = !(sorted.length === 1 && sorted[0].size === "Única");
  const totalStock = sorted.reduce((s, v) => s + v.stock, 0);
  const soldOut = totalStock === 0;
  const showPrices = useShowPrices();
  // Solo el calzado tiene tallas numéricas
  const esZapato = sorted.some((v) => !isNaN(parseFloat(v.size)));
  const chosen = selected ?? (available.length === 1 ? available[0].size : null);
  const canOrder = !soldOut && (!needsSize || chosen !== null);

  const message =
    `Hola, quiero pedir:\n${name}` +
    (needsSize && chosen ? `\nTalla: ${chosen}` : "") +
    (showPrices ? `\nPrecio: ${cop.format(price)}` : "") +
    (link ? `\n${link}` : "");
  const href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`;

  // Agotado: preguntar si hay otras tallas o si llega en próximos pedidos
  const item = kindOf(name) === "shoe" ? "este par agotado" : "esta prenda agotada";
  const askMessage =
    `Hola, vi ${item} en la tienda:\n${name}` +
    `\n¿Hay en otras tallas o llega en próximos pedidos?` +
    (link ? `\n${link}` : "");
  const askHref = `https://wa.me/${whatsapp}?text=${encodeURIComponent(askMessage)}`;

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* el usuario cerró el menú de compartir */
    }
  }

  const btn = "block w-full border-2 px-4 py-4 text-center text-sm font-bold uppercase tracking-[0.12em] transition-colors duration-150";

  return (
    <div className="mt-6">
      {showPrices && <p className="display text-4xl sm:text-5xl">{cop.format(price)}</p>}
      {descripcion && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#111]/75">{descripcion}</p>}
      {soldOut && <p className="stamp display mt-3 inline-block -rotate-2 px-3 py-1 text-lg">Agotado</p>}

      {needsSize && !soldOut && (
        <div className="mt-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#111]/60">Talla</p>
            {esZapato && <GuiaTallas genero={genero ?? undefined} />}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {sorted.map((v) => {
              const out = v.stock <= 0;
              const active = chosen === v.size;
              return (
                <button
                  key={v.id}
                  disabled={out}
                  onClick={() => setSelected(v.size)}
                  aria-pressed={active}
                  className={`grid h-12 min-w-12 place-items-center border-2 px-3 text-sm font-bold transition-all duration-150 ${
                    out
                      ? "cursor-not-allowed border-[#111]/15 text-[#111]/25 line-through"
                      : active
                      ? "-rotate-3 border-[#111] bg-[#60BCBE] text-[#111] shadow-[3px_3px_0_#111]"
                      : "border-[#111]/40 hover:border-[#111]"
                  }`}
                >
                  {v.size}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-8">
        {soldOut ? (
          <>
            <a
              href={askHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btn} border-[#111] bg-[#111] text-[#f4f1ea] hover:bg-[#60BCBE] hover:text-[#111]`}
            >
              Preguntar
            </a>
            <p className="mt-2 text-center text-xs text-[#111]/60">
              Te contamos si lo hay en otras tallas o si llega en un próximo pedido.
            </p>
          </>
        ) : canOrder ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btn} border-[#111] bg-[#111] text-[#f4f1ea] hover:bg-[#60BCBE] hover:text-[#111]`}
          >
            Pedir por WhatsApp
          </a>
        ) : (
          <span className={`${btn} cursor-not-allowed border-[#111]/25 text-[#111]/45`}>Elige una talla</span>
        )}
        <button
          onClick={share}
          className="mt-3 block w-full rounded-full border-2 border-[#111] px-4 py-3 text-center text-xs font-bold uppercase tracking-[0.1em] text-[#111] transition-colors hover:bg-[#111]/5"
        >
          {copied ? "Enlace copiado" : "Compartir enlace"}
        </button>
      </div>
    </div>
  );
}
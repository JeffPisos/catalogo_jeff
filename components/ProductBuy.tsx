"use client";

import { useEffect, useState } from "react";

type Variant = { id: string; size: string; stock: number };

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
function sizeRank(size: string) {
  const i = SIZE_ORDER.indexOf(size.toUpperCase());
  if (i >= 0) return i;
  const n = parseFloat(size);
  return isNaN(n) ? 1000 : 100 + n;
}

const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

export default function ProductBuy({
  id,
  name,
  price,
  variants,
  whatsapp,
}: {
  id: string;
  name: string;
  price: number;
  variants: Variant[];
  whatsapp: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setLink(window.location.href);
  }, [id]);

  const sorted = [...variants].sort((a, b) => sizeRank(a.size) - sizeRank(b.size));
  const available = sorted.filter((v) => v.stock > 0);
  const needsSize = !(sorted.length === 1 && sorted[0].size === "Única");
  const totalStock = sorted.reduce((s, v) => s + v.stock, 0);
  const soldOut = totalStock === 0;
  const chosen = selected ?? (available.length === 1 ? available[0].size : null);
  const canOrder = !soldOut && (!needsSize || chosen !== null);

  const message =
    `Hola, quiero pedir:\n${name}` +
    (needsSize && chosen ? `\nTalla: ${chosen}` : "") +
    `\nPrecio: ${cop.format(price)}` +
    (link ? `\n${link}` : "");
  const href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`;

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

  const btn = "stencil block w-full px-4 py-4 text-center text-lg transition-all duration-200";

  return (
    <div className="mt-6">
      <p className="stencil text-4xl text-[#ffd23f]">{cop.format(price)}</p>
      {soldOut ? (
        <p className="stencil mt-2 text-white/60">Agotado</p>
      ) : totalStock === 1 ? (
        <p className="stencil mt-2 text-[#ffd23f]">Pieza única: solo queda una</p>
      ) : totalStock <= 3 ? (
        <p className="stencil mt-2 text-[#19e0c8]">Quedan {totalStock}</p>
      ) : null}

      {needsSize && !soldOut && (
        <div className="mt-6">
          <p className="stencil text-sm tracking-wider text-white/60">Talla</p>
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
                  className={`stencil grid h-12 min-w-12 place-items-center border-2 px-3 text-base transition-all duration-150 ${
                    out
                      ? "cursor-not-allowed border-white/15 text-white/25 line-through"
                      : active
                      ? "-rotate-3 scale-110 border-[#111] bg-[#19e0c8] text-[#111] shadow-[2px_2px_0_#111]"
                      : "border-white/40 hover:border-white"
                  }`}
                >
                  {v.size}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-8 max-w-md">
        {soldOut ? (
          <span className={`${btn} cursor-not-allowed border-2 border-white/20 text-white/35`}>Agotado</span>
        ) : canOrder ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btn} -rotate-1 border-[3px] border-[#111] bg-[#ffd23f] text-[#111] shadow-[5px_5px_0_#111] hover:-translate-y-0.5 hover:rotate-0 hover:shadow-[7px_7px_0_#111]`}
          >
            Pedir por WhatsApp
          </a>
        ) : (
          <span className={`${btn} cursor-not-allowed border-2 border-white/20 text-white/40`}>Elige una talla</span>
        )}
        <button
          onClick={share}
          className="stencil mt-4 block w-full border-2 border-white/30 px-4 py-3 text-center text-sm tracking-wider text-white/80 transition-colors hover:border-white hover:text-white"
        >
          {copied ? "Enlace copiado" : "Compartir enlace"}
        </button>
      </div>
    </div>
  );
}
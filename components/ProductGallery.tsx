"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export default function ProductGallery({
  images,
  name,
  fallback,
}: {
  images: string[];
  name: string;
  fallback: React.ReactNode;
}) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [hover, setHover] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const touchX = useRef<number | null>(null);
  const n = images.length;

  const go = useCallback(
    (d: number) => {
      setI((v) => (v + d + n) % n);
      setZoomed(false);
    },
    [n]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowLeft" && n > 1) go(-1);
      if (e.key === "ArrowRight" && n > 1) go(1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, go, n]);

  function track(e: React.MouseEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  }

  const frame =
    "relative aspect-square overflow-hidden border-2 border-[#111] bg-[#2a3cff] shadow-[6px_6px_0_#111]";

  if (n === 0) return <div className={frame}>{fallback}</div>;

  const arrow =
    "absolute top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center border-2 border-[#111] bg-[#c6ff1a] text-xl text-[#111] shadow-[2px_2px_0_#111] transition-transform hover:scale-110";

  return (
    <div>
      <div
        className={`${frame} cursor-zoom-in`}
        onClick={() => {
          setHover(false);
          setOpen(true);
        }}
        // El acercamiento con el mouse solo en equipos con mouse (no en el celular)
        onMouseEnter={() => setHover(window.matchMedia("(hover: hover)").matches)}
        onMouseLeave={() => setHover(false)}
        onMouseMove={track}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null || n < 2) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[i]}
          alt={`${name}, foto ${i + 1} de ${n}`}
          draggable={false}
          className="h-full w-full object-cover transition-transform duration-200 ease-out"
          style={{ transform: hover ? "scale(1.9)" : "scale(1)", transformOrigin: origin }}
        />
        {n > 1 && (
          <>
            <button aria-label="Foto anterior" className={`${arrow} left-3`} onClick={(e) => { e.stopPropagation(); go(-1); }}>
              ‹
            </button>
            <button aria-label="Foto siguiente" className={`${arrow} right-3`} onClick={(e) => { e.stopPropagation(); go(1); }}>
              ›
            </button>
            <span className="absolute bottom-3 right-3 bg-[#111] px-2.5 py-1 text-[0.7rem] font-bold text-[#c6ff1a]">
              {i + 1} / {n}
            </span>
          </>
        )}
        <span className="pointer-events-none absolute bottom-3 left-3 bg-[#111] px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] text-[#f4f1ea]">
          Toca para ampliar
        </span>
      </div>

      {n > 1 && (
        <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto p-1">
          {images.map((src, k) => (
            <button
              key={src}
              onClick={() => { setI(k); setZoomed(false); }}
              aria-label={`Ver foto ${k + 1}`}
              aria-current={k === i}
              className={`h-20 w-20 shrink-0 overflow-hidden border-2 transition-all ${
                k === i ? "-rotate-2 border-[#111] shadow-[3px_3px_0_#111]" : "border-[#111]/25 opacity-70 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {open &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label={`Fotos de ${name}`} className="fixed inset-0 z-[70] bg-[#111110]/95">
            <div
              className={`absolute inset-0 flex items-center justify-center overflow-hidden ${zoomed ? "cursor-zoom-out" : "cursor-zoom-in"}`}
              onClick={() => setZoomed((z) => !z)}
              onMouseMove={track}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={images[i]}
                alt={`${name}, foto ${i + 1} de ${n}`}
                draggable={false}
                className="max-h-[92vh] max-w-full select-none object-contain transition-transform duration-200 ease-out"
                style={{ transform: zoomed ? "scale(2.6)" : "scale(1)", transformOrigin: origin }}
              />
            </div>
            <button
              aria-label="Cerrar"
              onClick={() => setOpen(false)}
              className="display absolute right-4 top-4 z-10 border-2 border-[#111] bg-[#c6ff1a] px-4 py-2 text-sm text-[#111] shadow-[3px_3px_0_#f4f1ea]"
            >
              Cerrar
            </button>
            {n > 1 && (
              <>
                <button aria-label="Foto anterior" className={`${arrow} left-4`} onClick={() => go(-1)}>‹</button>
                <button aria-label="Foto siguiente" className={`${arrow} right-4`} onClick={() => go(1)}>›</button>
              </>
            )}
            <span className="absolute bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#f4f1ea]/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[#f4f1ea]">
              {i + 1} / {n}{zoomed ? "" : "  Toca la foto para acercar"}
            </span>
          </div>,
          document.body
        )}
    </div>
  );
}
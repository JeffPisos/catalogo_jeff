"use client";

import { useRef, useState } from "react";

type Genero = "hombre" | "mujer";

// EURO de hombre, para CO 37 a 43.5 (la tabla no trae EURO para CO 44)
const EURO_HOMBRE = [38.5, 39, 40, 40.5, 41, 42, 42.5, 43, 44, 44.5, 45, 45.5, 46, 47];

const TABLAS = {
  // hombre: CO 37 a 44, USA = CO - 31, CM = CO - 13
  hombre: Array.from({ length: 15 }, (_, i) => {
    const co = 37 + i * 0.5;
    return { co, euro: EURO_HOMBRE[i] ?? "-", usa: co - 31, cm: co - 13 };
  }),
  // mujer: CO 35 a 41, EURO = CO, USA = CO - 30, CM = CO - 13
  mujer: Array.from({ length: 13 }, (_, i) => {
    const co = 35 + i * 0.5;
    return { co, euro: co, usa: co - 30, cm: co - 13 };
  }),
};

// Dibujo de cómo medir el pie (va incrustado para no tener que copiar otro archivo)
const DIBUJO =
  "data:image/webp;base64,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";

const PASOS = [
  "Mide en la tarde o en la noche.",
  "Pega una hoja de papel a un piso plano y duro para que no se resbale.",
  "Con las medias puestas, párate con un pie sobre la hoja y el peso repartido entre los dos.",
  "Pide a alguien que marque la punta del dedo gordo y el borde del talón, con el lápiz apuntando hacia abajo.",
  "Mide en centímetros la distancia entre las dos marcas.",
  "Repite con el otro pie y usa la medida más larga. Si queda entre dos tallas, elige la más grande.",
];

export default function GuiaTallas({ genero }: { genero?: string }) {
  // Acepta "Hombre", "MUJER", etc. Si no llega un género válido, se puede escoger.
  const g = genero?.toLowerCase();
  const fijo: Genero | null = g === "hombre" || g === "mujer" ? g : null;
  const [elegido, setElegido] = useState<Genero>("hombre");
  const [medida, setMedida] = useState("");
  const ventana = useRef<HTMLDialogElement>(null);

  const actual = fijo ?? elegido;
  const tabla = TABLAS[actual];
  const cm = Number(medida.replace(",", "."));
  const min = tabla[0].cm;
  const max = tabla[tabla.length - 1].cm;
  const talla = cm > min - 0.5 && cm <= max ? tabla.find((f) => f.cm >= cm) : undefined;

  return (
    <>
      <button
        type="button"
        onClick={() => ventana.current?.showModal()}
        className="cursor-pointer text-[0.7rem] font-bold uppercase underline underline-offset-2"
      >
        Guía de tallas
      </button>

      {/* showModal() la pone por encima de todo; se cierra con ✕, Esc o tocando afuera */}
      <dialog
        ref={ventana}
        onClick={(e) => e.target === e.currentTarget && ventana.current?.close()}
        aria-label="Guía de tallas"
        className="m-auto max-h-[90vh] w-[min(94vw,34rem)] overflow-y-auto border-2 border-[var(--tinta)] bg-[var(--papel)] p-0 text-left text-[var(--tinta)] shadow-[6px_6px_0_var(--tinta)] backdrop:bg-black/60"
      >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b-2 border-[var(--tinta)] bg-[var(--acido)] px-5 py-4 font-bold uppercase sm:px-7">
        <span>Guía de tallas ({actual})</span>
        <button type="button" onClick={() => ventana.current?.close()} aria-label="Cerrar" className="cursor-pointer px-2 text-lg">
          ✕
        </button>
      </div>

      <div className="space-y-8 px-5 py-6 text-sm leading-relaxed sm:px-7">
        {!fijo && (
          <div className="flex gap-2">
            {(["hombre", "mujer"] as const).map((op) => (
              <button
                key={op}
                type="button"
                onClick={() => setElegido(op)}
                className={`border-2 border-[var(--tinta)] px-3 py-1 capitalize ${actual === op ? "bg-[var(--tinta)] text-[var(--papel)]" : ""}`}
              >
                {op}
              </button>
            ))}
          </div>
        )}

        <p>Las tallas de los botones de compra son USA.</p>

        <div className="overflow-x-auto border-2 border-[var(--tinta)]">
          <table className="w-full text-center">
            <thead className="bg-[var(--tinta)] text-[var(--papel)]">
              <tr>
                <th className="py-3">CO</th>
                <th>EURO</th>
                <th>USA</th>
                <th>CM</th>
              </tr>
            </thead>
            <tbody>
              {tabla.map((f) => (
                <tr
                  key={f.co}
                  className={`border-b border-[var(--concreto-osc)] ${talla?.co === f.co ? "bg-[var(--acido)] font-bold" : ""}`}
                >
                  <td className="py-2.5">{f.co}</td>
                  <td>{f.euro}</td>
                  <td>{f.usa}</td>
                  <td>{f.cm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h4 className="text-base font-bold uppercase">Cómo medir tu pie</h4>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={DIBUJO}
            alt="Pie con media sobre una hoja de papel, midiendo el largo del talón a la punta"
            className="mx-auto my-5 w-full max-w-xs border-2 border-[var(--tinta)]"
          />
          <ol className="list-decimal space-y-3 pl-5">
            {PASOS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </div>

        <label className="block font-bold">
          Largo de tu pie (cm)
          <input
            type="text"
            inputMode="decimal"
            value={medida}
            onChange={(e) => setMedida(e.target.value)}
            placeholder="Ej: 25,5"
            className="mt-3 block w-full border-2 border-[var(--tinta)] bg-white px-3 py-3 text-base font-normal"
          />
        </label>
        {medida && (
          <p aria-live="polite">
            {talla
              ? `Tu talla sugerida es USA ${talla.usa} (CO ${talla.co}).`
              : `Escribe una medida entre ${min} y ${max} cm.`}
          </p>
        )}
      </div>
      </dialog>
    </>
  );
}
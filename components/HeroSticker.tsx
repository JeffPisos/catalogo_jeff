"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import tenis from "./hero/tenis.png";
import gorra from "./hero/gorra.png";
import hoodie from "./hero/hoodie.png";
import chaqueta from "./hero/chaqueta.png";

const ITEMS = [tenis, gorra, hoodie, chaqueta];
const TIEMPO = 3000; // milisegundos entre imágenes

export default function HeroSticker() {
  const [i, setI] = useState<number | null>(null);

  useEffect(() => {
    const inicio = setTimeout(() => setI(Math.floor(Math.random() * ITEMS.length)), 0);
    const giro = setInterval(
      () => setI((n) => (n === null ? 0 : (n + 1) % ITEMS.length)),
      TIEMPO
    );
    return () => {
      clearTimeout(inicio);
      clearInterval(giro);
    };
  }, []);

  if (i === null) return null;

  return (
    <Image
      key={i}
      src={ITEMS[i]}
      alt=""
      sizes="(min-width: 1024px) 26vw, 0px"
      className="pop-in aspect-square h-auto w-full object-contain"
    />
  );
}
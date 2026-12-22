"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import tenis from "./hero/tenis.png";
import gorra from "./hero/gorra.png";
import hoodie from "./hero/hoodie.png";
import chaqueta from "./hero/chaqueta.png";

const ITEMS = [tenis, gorra, hoodie, chaqueta];
const KEY = "perzho-hero";

export default function HeroSticker() {
  const [i, setI] = useState<number | null>(null);

  useEffect(() => {
    // Se elige al azar al cargar, y se evita repetir la misma que salió la última vez
    let last = -1;
    try {
      last = Number(sessionStorage.getItem(KEY) ?? -1);
    } catch {}
    let next = Math.floor(Math.random() * ITEMS.length);
    if (next === last) next = (next + 1 + Math.floor(Math.random() * (ITEMS.length - 1))) % ITEMS.length;
    try {
      sessionStorage.setItem(KEY, String(next));
    } catch {}
    setI(next);
  }, []);

  if (i === null) return null;

  return (
    <Image
      key={i}
      src={ITEMS[i]}
      alt=""
      sizes="(min-width: 1024px) 26vw, 0px"
      className="pop-in h-auto w-full"
    />
  );
}
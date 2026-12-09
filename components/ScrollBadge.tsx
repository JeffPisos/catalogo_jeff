"use client";

import { useEffect, useRef } from "react";

export default function ScrollBadge() {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (ref.current) ref.current.style.transform = `rotate(${window.scrollY * 0.35}deg)`;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div className="relative h-28 w-28 sm:h-36 sm:w-36" aria-hidden>
      <svg ref={ref} viewBox="0 0 120 120" className="h-full w-full">
        <defs>
          <path id="badge-circle" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <circle cx="60" cy="60" r="58" fill="#10122b" />
        <text fill="#ffd23f" fontSize="9" fontWeight="700" className="font-display">
          <textPath href="#badge-circle" textLength="270" lengthAdjust="spacing">
            solo una pieza • solo una pieza •
          </textPath>
        </text>
      </svg>
      <span className="font-display absolute inset-0 grid place-items-center text-2xl font-black text-[#ffd23f]">
        1/1
      </span>
    </div>
  );
}
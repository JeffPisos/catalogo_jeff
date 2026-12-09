export type Kind = "shoe" | "hoodie" | "tee" | "pants" | "cap" | "bag";

export function kindOf(text: string): Kind {
  const t = text.toLowerCase();
  if (/tenis|zapat|bota|sneaker/.test(t)) return "shoe";
  if (/hoodie|jacket|crewneck|buzo|chaqueta/.test(t)) return "hoodie";
  if (/camis|tee|polo/.test(t)) return "tee";
  if (/pant|short|jogger/.test(t)) return "pants";
  if (/gorra|cap/.test(t)) return "cap";
  return "bag";
}

export default function Art({
  kind, a, b, c, stroke = "#111111", sole = "#ffffff", className,
}: {
  kind: Kind; a: string; b: string; c: string; stroke?: string; sole?: string; className?: string;
}) {
  const S = { stroke, strokeWidth: 5, strokeLinejoin: "round" as const };
  return (
    <svg viewBox={kind === "shoe" ? "0 0 300 160" : "0 0 200 200"} className={className} aria-hidden fill="none">
      {kind === "shoe" && (
        <>
          <path d="M30 112 L34 60 Q36 40 58 38 L96 36 Q110 36 118 48 Q134 66 160 70 L226 82 Q276 92 282 112Z" fill={a} {...S} />
          <path d="M226 82 Q276 92 282 112 L212 112 Q212 92 226 82Z" fill={b} {...S} />
          <path d="M30 112 L34 60 Q36 40 58 38 L66 112Z" fill={b} {...S} />
          <path d="M100 106 Q150 70 208 98" stroke={c} strokeWidth={10} strokeLinecap="round" />
          <path d="M124 60 l20 12 M136 52 l20 12 M148 56 l18 10" stroke={sole} strokeWidth={4} strokeLinecap="round" />
          <path d="M10 128 Q10 112 30 112 L270 112 Q292 112 292 128 Q292 146 270 146 L32 146 Q10 146 10 128Z" fill={sole} {...S} />
        </>
      )}
      {kind === "hoodie" && (
        <>
          <path d="M62 44 Q100 66 138 44 L184 74 L166 114 L148 104 L148 184 L52 184 L52 104 L34 114 L16 74Z" fill={a} {...S} />
          <path d="M66 42 Q100 0 134 42 Q100 62 66 42Z" fill={b} {...S} />
          <path d="M70 140 L130 140 L124 168 L76 168Z" fill={b} {...S} />
          <path d="M92 66 V92 M108 66 V92" stroke={c} strokeWidth={5} strokeLinecap="round" />
        </>
      )}
      {kind === "tee" && (
        <>
          <path d="M62 30 Q100 52 138 30 L184 62 L166 100 L148 90 L148 178 L52 178 L52 90 L34 100 L16 62Z" fill={a} {...S} />
          <path d="M62 30 Q100 52 138 30" stroke={b} strokeWidth={9} strokeLinecap="round" />
          <path d="M52 122 H148" stroke={c} strokeWidth={10} />
        </>
      )}
      {kind === "pants" && (
        <>
          <path d="M54 20 H146 L154 184 H108 L100 80 L92 184 H46Z" fill={a} {...S} />
          <rect x="54" y="20" width="92" height="20" fill={b} {...S} />
          <path d="M64 50 L58 176" stroke={c} strokeWidth={8} />
        </>
      )}
      {kind === "cap" && (
        <>
          <path d="M30 124 Q30 52 100 50 Q170 52 170 124Z" fill={a} {...S} />
          <path d="M100 50 V124" stroke={b} strokeWidth={5} />
          <path d="M150 124 Q200 120 196 138 Q150 144 118 130Z" fill={b} {...S} />
          <circle cx="100" cy="48" r="7" fill={c} {...S} />
        </>
      )}
      {kind === "bag" && (
        <>
          <path d="M70 70 Q70 24 100 24 Q130 24 130 70" stroke={stroke} strokeWidth={8} />
          <rect x="40" y="70" width="120" height="110" rx="22" fill={a} {...S} />
          <rect x="40" y="100" width="120" height="22" fill={b} {...S} />
          <circle cx="100" cy="111" r="8" fill={c} {...S} />
        </>
      )}
    </svg>
  );
}
import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";

// A hillside market drawn with the same palette as the account and seller pages.
export function MarketHills() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 -38 600 358"
      className="block w-full"
      fill="none"
    >
      <circle cx="435" cy="116" r="82" fill="#f0d78c" />
      {[101, 125, 151].map((r) => (
        <circle
          key={r}
          cx="435"
          cy="116"
          r={r}
          stroke="#f0d78c"
          strokeOpacity=".2"
        />
      ))}
      <path d="M0 156 Q95 49 241 132 T600 92 V320 H0Z" fill="#7197dc" />
      <path
        d="M0 100 Q88 84 230 182 Q340 238 600 111 V320 H0Z"
        fill="#225cb1"
      />
      {Array.from({ length: 9 }, (_, i) => (
        <path
          key={i}
          d="M0 111 Q88 95 230 193 Q340 249 600 122"
          transform={"translate(0 " + i * 10 + ")"}
          stroke="#a4c9ff"
          strokeOpacity=".35"
        />
      ))}
      <path d="M0 241 Q220 122 600 231 V320 H0Z" fill="#e8b762" />
      <path d="M0 301 Q200 186 600 249 V320 H0Z" fill="#b95938" />
      {[55, 104, 503, 537].map((x, i) => (
        <g
          key={x}
          transform={"translate(" + x + " " + (i % 2 ? 165 : 136) + ")"}
        >
          <ellipse rx="19" ry="55" fill="#0c397b" />
          <path d="M0 -25V98" stroke="#041c49" strokeWidth="5" />
        </g>
      ))}
      {[0, 1, 2].map((n) => (
        <g
          key={n}
          transform={
            "translate(" + (133 + n * 112) + " " + (n === 1 ? 120 : 153) + ")"
          }
        >
          <path d="M0 20H109V120H0Z" fill={n === 1 ? "#f9edd0" : "#e5cc94"} />
          <path d="M12 51H97V120H12Z" fill="#0b337b" />
          <path d="M21 66H88V118H21Z" fill="#041c49" />
          <path d="M11 97H98V121H11Z" fill="#c78046" />
          {Array.from({ length: 6 }, (_, i) => (
            <circle
              key={i}
              cx={23 + 13 * i}
              cy="91"
              r="6"
              fill={i % 2 ? "#e6b44f" : "#db7347"}
            />
          ))}
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d={
                "M" +
                (2 + 15 * i) +
                " 0 h15 l" +
                (i - 2) +
                " 30 v5 a8 8 0 0 1 -16 0 v-5 Z"
              }
              transform={"translate(" + (i - 3) + " 0)"}
              fill={i % 2 ? "#fbefcd" : n === 1 ? "#bf5336" : "#1956bf"}
            />
          ))}
        </g>
      ))}
      <path d="M0 238 Q180 311 302 272 T600 218 V320 H0Z" fill="#042963" />
      <path d="M0 275 Q260 348 600 244 V320 H0Z" fill="#041c49" />
      <path d="M300 249Q184 276 384 320H504Q254 264 321 249Z" fill="#f0d78c" />
    </svg>
  );
}

export function MarketPoster({
  title,
  accent,
  children,
}: {
  title: string;
  accent: string;
  children: ReactNode;
}) {
  const localize = translator(useLocale());

  return (
    <div className="flex min-w-0 flex-col justify-between overflow-hidden rounded-panel bg-brand-950 text-white">
      <div className="px-6 pt-7 sm:px-10 sm:pt-10">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-gold-300">
          {localize("Weitrade · Global marketplace")}
        </p>
        <h1 className="mt-4 font-display text-3xl font-bold leading-[1.06] tracking-tight sm:text-5xl">
          {localize(title)}{" "}
          <em className="font-editorial font-normal text-gold-300">
            {localize(accent)}
          </em>
        </h1>
        <div className="mt-4 max-w-md text-sm leading-relaxed text-brand-100 sm:text-base">
          {children}
        </div>
      </div>
      <MarketHills />
    </div>
  );
}

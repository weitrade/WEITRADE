/**
 * Approved storefront brand palette. Pure data (no imports) so it can be used
 * from server components, client forms and Node unit tests.
 *
 * The database restricts shops.brand_color to these same identifiers.
 */
export const BRAND_COLOR_IDS = [
  "forest",
  "terracotta",
  "gold",
  "ocean",
  "plum",
  "rose",
  "sage",
  "ink",
] as const;

export type BrandColor = (typeof BRAND_COLOR_IDS)[number];

export interface BrandPalette {
  id: BrandColor;
  label: string;
  hint: string;
  /** Strong brand tone for banners, buttons and accent rules. */
  primary: string;
  /** Slightly deeper tone for hover states and headings. */
  deep: string;
  /** Soft tint for backgrounds and badges. */
  soft: string;
  /** Text colour that reads clearly on the soft tint. */
  onSoft: string;
  /** Subtle border that matches the tint. */
  border: string;
}

export const BRAND_PALETTES: Record<BrandColor, BrandPalette> = {
  forest: {
    id: "forest",
    label: "Forest",
    hint: "Deep green, the Weitrade signature",
    primary: "#18513f",
    deep: "#10332a",
    soft: "#eef6f1",
    onSoft: "#10332a",
    border: "#b4d7c3",
  },
  terracotta: {
    id: "terracotta",
    label: "Terracotta",
    hint: "Warm clay and sunset tones",
    primary: "#b65324",
    deep: "#7a361f",
    soft: "#fdf4ec",
    onSoft: "#642e1d",
    border: "#f4caa6",
  },
  gold: {
    id: "gold",
    label: "Harvest gold",
    hint: "Golden, warm and welcoming",
    primary: "#8a641a",
    deep: "#5c420f",
    soft: "#f8eed5",
    onSoft: "#4a3509",
    border: "#e5d3a4",
  },
  ocean: {
    id: "ocean",
    label: "Lake ocean",
    hint: "Calm blue inspired by Lake Kivu",
    primary: "#1f5f86",
    deep: "#123c56",
    soft: "#e6f1f8",
    onSoft: "#10344a",
    border: "#b7d3e5",
  },
  plum: {
    id: "plum",
    label: "Plum",
    hint: "Bold, creative and distinctive",
    primary: "#6d3f7d",
    deep: "#472653",
    soft: "#f4ecf7",
    onSoft: "#3c2147",
    border: "#d6c0df",
  },
  rose: {
    id: "rose",
    label: "Rose clay",
    hint: "Soft, friendly and modern",
    primary: "#a04a5c",
    deep: "#692c39",
    soft: "#fbeef1",
    onSoft: "#5b2431",
    border: "#e8c3cb",
  },
  sage: {
    id: "sage",
    label: "Sage",
    hint: "Natural, calm and grounded",
    primary: "#4d7346",
    deep: "#304a2b",
    soft: "#e9f0e6",
    onSoft: "#2a4026",
    border: "#c2d4bb",
  },
  ink: {
    id: "ink",
    label: "Ink",
    hint: "Classic, minimal and editorial",
    primary: "#15241e",
    deep: "#0b1310",
    soft: "#eceeed",
    onSoft: "#15241e",
    border: "#c4cac7",
  },
};

/**
 * Fixed Weitrade storefront palette. The public seller storefront keeps the
 * marketplace blue-and-white identity instead of the seller-selected palette.
 */
export const STOREFRONT_THEME = {
  primary: "#0756B9",
  deep: "#063B80",
  accent: "#2D83E8",
  soft: "#F3F7FC",
  canvas: "#FFFFFF",
  ink: "#10233F",
  onSoft: "#063B80",
  border: "#D6E3F5",
} as const;

export const BRAND_PALETTE_LIST: readonly BrandPalette[] = BRAND_COLOR_IDS.map(
  (id) => BRAND_PALETTES[id],
);

export function getBrandPalette(color: string | null | undefined): BrandPalette {
  if (color && color in BRAND_PALETTES) {
    return BRAND_PALETTES[color as BrandColor];
  }
  return BRAND_PALETTES.forest;
}

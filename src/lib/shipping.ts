export interface MarketSettings {
  domestic_fee: number | null;
  international_fee: number | null;
  international_enabled: boolean;
  store_layout: "classic" | "compact" | "gallery";
  announcement: string;
}
export interface ShippingShop {
  id: string;
  name: string;
  currency: string;
  subtotal: number;
  country: string;
  domestic_fee: number | null;
  international_fee: number | null;
  international_enabled: boolean;
}
export function quote(shop: ShippingShop, destination: string) {
  const local = shop.country === destination;
  const fee = local ? shop.domestic_fee : shop.international_fee;
  return {
    ...shop,
    allowed: local || shop.international_enabled,
    fee,
    total: shop.subtotal + (fee ?? 0),
  };
}

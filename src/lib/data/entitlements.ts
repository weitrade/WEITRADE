import "server-only";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const entitlementSchema = z.object({
  name: z.string(),
  premium: z.boolean(),
  sponsored: z.boolean(),
  analytics: z.boolean().optional(),
  international: z.string().optional(),
  prioritySupport: z.boolean().optional(),
  shopLimit: z.number().int().positive().optional(),
  limit: z.number().int().nonnegative(),
  used: z.number().int().nonnegative(),
});

// An unavailable check must never grant a free allocation or premium features.
export async function getEntitlements(shopId: string | null) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_entitlements", { p_shop_id: shopId });
  const parsed = entitlementSchema.safeParse(data);
  return error || !parsed.success ? null : parsed.data;
}

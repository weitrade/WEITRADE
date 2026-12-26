import { NextResponse } from "next/server";

import { getInternalWebhookSecret } from "@/lib/billing/config";
import { safeEqual } from "@/lib/security/safe-equal";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authorization = request.headers.get("authorization") ?? "";
  if (!cronSecret || !safeEqual(authorization, `Bearer ${cronSecret}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const internalSecret = getInternalWebhookSecret();
  if (!internalSecret) {
    return NextResponse.json({ error: "Webhook secret is not configured." }, { status: 503 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("expire_seller_subscriptions_secure", {
    p_webhook_secret: internalSecret,
  });
  if (error) {
    console.error("[subscriptions/expire] expire_seller_subscriptions_secure failed", error);
    return NextResponse.json({ error: "Processing failed." }, { status: 500 });
  }

  return NextResponse.json({ expired: data ?? 0 });
}

export async function POST(request: Request) {
  return GET(request);
}

"use client";

import { Heart, LoaderCircle, UserPlus } from "lucide-react";
import { useLocale } from "next-intl";
import { useTransition } from "react";

import { translator } from "@/i18n/translate";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  toggleSellerFollowAction,
  toggleShopFollowAction,
} from "@/lib/follows/actions";

interface FollowShopButtonProps {
  shopId: string;
  slug: string;
  signedIn: boolean;
  following: boolean;
  followerCount: number;
  className?: string;
}

export function FollowShopButton({
  shopId,
  slug,
  signedIn,
  following,
  followerCount,
  className,
}: FollowShopButtonProps) {
  const localize = translator(useLocale());
  const [pending, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <div className={cn("flex flex-wrap items-center gap-2", className)}>
        <a
          href={`/login?next=${encodeURIComponent(`/shop/${slug}`)}`}
          className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-[var(--shop-border)] bg-surface px-3 text-xs font-semibold text-[var(--shop-deep)] transition hover:border-[var(--shop-accent)] hover:bg-[var(--shop-soft)]"
        >
          <UserPlus aria-hidden="true" className="size-4" />
          {localize("Follow shop")}
        </a>
        {followerCount > 0 ? (
          <span className="text-xs font-medium text-muted">
            {followerCount === 1
              ? localize("1 follower")
              : localize.format("{0} followers", [followerCount])}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <form
        action={(formData) => {
          startTransition(async () => {
            await toggleShopFollowAction(formData);
          });
        }}
      >
        <input type="hidden" name="shopId" value={shopId} />
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="nextPath" value={`/shop/${slug}`} />
        <Button
          type="submit"
          variant={following ? "secondary" : "primary"}
          size="sm"
          disabled={pending}
          className="min-h-9 px-3 text-xs"
          style={following ? undefined : { backgroundColor: "var(--shop-primary)" }}
        >
          {pending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <Heart
              aria-hidden="true"
              className="size-4"
              fill={following ? "currentColor" : "none"}
            />
          )}
          {following ? localize("Following") : localize("Follow shop")}
        </Button>
      </form>
      {followerCount > 0 ? (
        <span className="text-xs font-medium text-muted">
          {followerCount === 1
            ? localize("1 follower")
            : localize.format("{0} followers", [followerCount])}
        </span>
      ) : null}
    </div>
  );
}

interface FollowSellerButtonProps {
  sellerId: string;
  signedIn: boolean;
  following: boolean;
  followerCount: number;
  nextPath: string;
  className?: string;
}

export function FollowSellerButton({
  sellerId,
  signedIn,
  following,
  followerCount,
  nextPath,
  className,
}: FollowSellerButtonProps) {
  const localize = translator(useLocale());
  const [pending, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <a
        href={`/login?next=${encodeURIComponent(nextPath)}`}
        className={cn(
          "inline-flex min-h-9 items-center gap-2 rounded-xl border border-line px-3 text-xs font-semibold text-ink-soft transition hover:border-brand-300 hover:text-brand-800",
          className,
        )}
      >
        <UserPlus aria-hidden="true" className="size-4" />
        {localize("Follow seller")}
      </a>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <form
        action={(formData) => {
          startTransition(async () => {
            await toggleSellerFollowAction(formData);
          });
        }}
      >
        <input type="hidden" name="sellerId" value={sellerId} />
        <input type="hidden" name="nextPath" value={nextPath} />
        <Button
          type="submit"
          variant={following ? "secondary" : "primary"}
          size="sm"
          disabled={pending}
          className="min-h-9 px-3 text-xs"
        >
          {pending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <Heart
              aria-hidden="true"
              className="size-4"
              fill={following ? "currentColor" : "none"}
            />
          )}
          {following ? localize("Following") : localize("Follow seller")}
        </Button>
      </form>
      {followerCount > 0 ? (
        <span className="text-xs font-medium text-muted">
          {followerCount === 1
            ? localize("1 follower")
            : localize.format("{0} followers", [followerCount])}
        </span>
      ) : null}
    </div>
  );
}
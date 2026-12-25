import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ArrowLeft, Send } from "lucide-react";

import { SellerHeader } from "@/components/seller/workspace";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import { ConversationReadMarker } from "@/components/messages/conversation-read-marker";
import { getConversationDetail } from "@/lib/data/messages";
import {
  sendMessageAction,
  markConversationReadAction,
} from "@/lib/messaging/actions";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Conversation") };
}

export default async function SellerConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const localize = translator(await getLocale());

  await requireRole(["seller"], "/seller/messages");
  const { id } = await params;
  const { data, error } = await getConversationDetail(id);

  if (error || !data) {
    return (
      <EmptyState
        icon={ArrowLeft}
        title={localize("Conversation not found")}
        description={localize(
          "This conversation does not exist or you do not have access.",
        )}
        action={
          <ButtonLink href="/seller/messages" variant="secondary">
            <Translation id="Back" />
          </ButtonLink>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <SellerHeader
        eyebrow={localize("Messages")}
        title={data.shopName}
        description={data.subject ?? localize("Conversation with customer")}
        actions={
          <ButtonLink href="/seller/messages" variant="secondary">
            <ArrowLeft className="size-4" />
            <Translation id="Back" />
          </ButtonLink>
        }
      />

      <ConversationReadMarker conversationId={data.id} />
      <Card className="mx-auto max-w-3xl">
        <CardBody className="space-y-4">
          <div className="space-y-5">
            {data.messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.isMine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm ${m.isMine ? "bg-brand-900 text-white rounded-br-none" : "bg-surface-muted text-ink rounded-bl-none"}`}
                >
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p
                    className={`mt-1 text-[0.65rem] ${m.isMine ? "text-white/70" : "text-muted"}`}
                  >
                    {localize.date(m.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <form
            action={sendMessageAction}
            className="space-y-3 border-t border-line pt-5"
          >
            <input type="hidden" name="conversationId" value={data.id} />
            <label htmlFor="reply" className="font-semibold">
              {localize("Your reply")}
            </label>
            <textarea
              id="reply"
              name="body"
              rows={3}
              required
              maxLength={2000}
              className="block w-full rounded-card border border-line bg-canvas p-3 focus:ring-2 focus:ring-brand-600"
            />
            <Button type="submit">
              <Send className="size-4" />
              {localize("Send")}
            </Button>
          </form>

          <form action={markConversationReadAction}>
            <input type="hidden" name="conversationId" value={data.id} />
            <button type="submit" className="market-link">
              {localize("Mark as read")}
            </button>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}

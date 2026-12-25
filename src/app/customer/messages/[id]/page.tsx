import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { CheckCheck, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { getConversationDetail } from "@/lib/data/messages";
import {
  markConversationReadAction,
  sendMessageAction,
} from "@/lib/messaging/actions";
import { AccountPage } from "@/components/shared/customer-ui";
import { ConversationReadMarker } from "@/components/messages/conversation-read-marker";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Conversation") };
}

export default async function CustomerConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const localize = translator(await getLocale());

  await requireUser("/customer/messages");
  const { id } = await params;
  const { data, error } = await getConversationDetail(id);

  if (error || !data)
    return (
      <AccountPage title={localize("Conversation unavailable")} back="messages">
        <p>{localize("We couldn’t open this conversation.")}</p>
      </AccountPage>
    );
  return (
    <AccountPage
      title={data.shopName}
      description={data.subject}
      back="messages"
      action={
        <form action={markConversationReadAction}>
          <input type="hidden" name="conversationId" value={data.id} />
          <Button type="submit" variant="secondary">
            <CheckCheck size={16} />
            <Translation id="Mark as read" />
          </Button>
        </form>
      }
    >
      <ConversationReadMarker conversationId={data.id} />
      <div className="mx-auto max-w-3xl rounded-panel border border-line bg-white p-4 sm:p-6">
        <ol className="space-y-5">
          {data.messages.map((m) => (
            <li
              key={m.id}
              className={
                m.isMine
                  ? "ml-auto w-fit max-w-[88%] text-right"
                  : "w-fit max-w-[88%]"
              }
            >
              <p className="mb-1 text-xs text-muted">
                {m.isMine ? localize("You") : data.shopName} ·{" "}
                {localize.date(m.createdAt)}
              </p>
              <p
                className={
                  "whitespace-pre-wrap rounded-card px-4 py-3 text-left " +
                  (m.isMine
                    ? "rounded-tr-none bg-brand-900 text-white"
                    : "rounded-tl-none bg-surface-muted")
                }
              >
                {m.body}
              </p>
            </li>
          ))}
        </ol>
        <form
          action={sendMessageAction}
          className="mt-6 border-t border-line pt-5"
        >
          <input type="hidden" name="conversationId" value={data.id} />
          <label className="font-semibold" htmlFor="reply">
            {localize("Your reply")}
          </label>
          <textarea
            className="my-3 block w-full rounded-card border border-line p-3 focus:ring-2 focus:ring-brand-600"
            id="reply"
            name="body"
            required
            rows={3}
            maxLength={2000}
            autoComplete="off"
          />
          <Button type="submit">
            <Send size={16} /> {localize("Send message")}
          </Button>
        </form>
      </div>
    </AccountPage>
  );
}

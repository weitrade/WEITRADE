"use client";

import { useEffect } from "react";

import { markConversationReadAction } from "@/lib/messaging/actions";

export function ConversationReadMarker({
  conversationId,
}: {
  conversationId: string;
}) {
  useEffect(() => {
    const formData = new FormData();
    formData.set("conversationId", conversationId);
    void markConversationReadAction(formData);
  }, [conversationId]);

  return null;
}
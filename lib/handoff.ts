import { updateConversation } from './db';

export async function triggerHandoff(conversationId: number): Promise<void> {
  await updateConversation(conversationId, {
    requires_human: true,
    ai_muted: true,
  });
}

export async function reactivateAI(conversationId: number): Promise<void> {
  await updateConversation(conversationId, {
    requires_human: false,
    ai_muted: false,
  });
}

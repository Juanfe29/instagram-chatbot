import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { HumanMessage, SystemMessage, AIMessage } from '@langchain/core/messages';
import { getSetting, getRecentMessages, getUpcomingEvents } from './db';
import { query as vectorQuery } from './vectors';

let model: ChatGoogleGenerativeAI;

function getModel(): ChatGoogleGenerativeAI {
  if (!model) {
    model = new ChatGoogleGenerativeAI({
      modelName: 'gemini-2.0-flash',
      apiKey: process.env.GEMINI_API_KEY!,
      temperature: 0.7,
      maxOutputTokens: 300,
    });
  }
  return model;
}

export interface AgentResponse {
  text: string;
  shouldHandoff: boolean;
}

export async function generateResponse(
  conversationId: number,
  userMessage: string,
  followerCount: number
): Promise<AgentResponse> {
  const systemPrompt = (await getSetting('system_prompt')) || '';
  const tone = (await getSetting('tone')) || 'casual';
  const history = await getRecentMessages(conversationId, 20);

  let knowledgeContext = '';
  try {
    const docs = await vectorQuery(userMessage, 3);
    if (docs.length > 0) {
      knowledgeContext = '\n\nRELEVANT KNOWLEDGE:\n' + docs.join('\n---\n');
    }
  } catch {
    // Vector store might be empty
  }

  let eventsContext = '';
  try {
    const events = await getUpcomingEvents();
    if (events.length > 0) {
      eventsContext =
        '\n\nUPCOMING EVENTS:\n' +
        events.map((e) => `- ${e.title} on ${e.date} at ${e.location}: ${e.description}`).join('\n');
    } else {
      eventsContext = '\n\nUPCOMING EVENTS: No events currently scheduled.';
    }
  } catch {
    // DB might not be ready
  }

  const fullSystemPrompt =
    systemPrompt +
    `\n\nTone: ${tone}` +
    `\n\nUser's follower count: ${followerCount}` +
    knowledgeContext +
    eventsContext;

  const messages: (SystemMessage | HumanMessage | AIMessage)[] = [
    new SystemMessage(fullSystemPrompt),
  ];

  for (const msg of history) {
    if (msg.sender === 'user') {
      messages.push(new HumanMessage(msg.text));
    } else {
      messages.push(new AIMessage(msg.text));
    }
  }

  messages.push(new HumanMessage(userMessage));

  const response = await getModel().invoke(messages);
  const responseText =
    typeof response.content === 'string' ? response.content : String(response.content);

  const shouldHandoff = checkHandoff(responseText, userMessage, followerCount);

  return { text: responseText, shouldHandoff };
}

function checkHandoff(
  responseText: string,
  userMessage: string,
  followerCount: number
): boolean {
  const lowerResponse = responseText.toLowerCase();
  const lowerMessage = userMessage.toLowerCase();

  if (lowerResponse.includes('katlyn will follow up')) return true;

  const collabKeywords = ['collab', 'collaboration', 'partner', 'partnership', 'ambassador', 'influencer'];
  if (collabKeywords.some((kw) => lowerMessage.includes(kw)) && followerCount > 3700) return true;

  if (lowerResponse.includes('katlyn') && lowerResponse.includes('help')) return true;

  return false;
}

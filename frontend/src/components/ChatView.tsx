import { useState, useEffect, useRef } from 'react';
import { getMessages, sendReply, toggleHandoff, getConversation, deleteConversation } from '../api/client';
import MessageBubble from './MessageBubble';

interface ChatViewProps {
  conversationId: number;
  onUpdate?: () => void;
  onDeleted?: () => void;
}

export default function ChatView({ conversationId, onUpdate, onDeleted }: ChatViewProps) {
  const [messages, setMessages] = useState<any[]>([]);
  const [conversation, setConversation] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    const [msgs, conv] = await Promise.all([
      getMessages(conversationId),
      getConversation(conversationId),
    ]);
    setMessages(msgs);
    setConversation(conv);
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!reply.trim() || sending) return;
    setSending(true);
    try {
      await sendReply(conversationId, reply.trim());
      setReply('');
      await load();
      onUpdate?.();
    } finally {
      setSending(false);
    }
  };

  const handleHandoff = async (action: 'mute' | 'unmute') => {
    await toggleHandoff(conversationId, action);
    await load();
    onUpdate?.();
  };

  const handleDelete = async () => {
    if (!confirm('Delete this conversation? This cannot be undone.')) return;
    await deleteConversation(conversationId);
    onDeleted?.();
  };

  if (!conversation) return null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b px-4 py-3 flex items-center justify-between bg-white">
        <div>
          <span className="font-semibold">@{conversation.username || 'unknown'}</span>
          <span className="text-xs text-gray-400 ml-2">
            {conversation.follower_count.toLocaleString()} followers
          </span>
        </div>
        <div className="flex gap-2">
          {conversation.ai_muted ? (
            <button
              onClick={() => handleHandoff('unmute')}
              className="text-xs bg-green-100 text-green-700 px-3 py-1 rounded-full hover:bg-green-200 transition"
            >
              Reactivate AI
            </button>
          ) : (
            <button
              onClick={() => handleHandoff('mute')}
              className="text-xs bg-orange-100 text-orange-700 px-3 py-1 rounded-full hover:bg-orange-200 transition"
            >
              Take Over
            </button>
          )}
          {conversation.requires_human && (
            <span className="text-xs bg-red-100 text-red-600 px-3 py-1 rounded-full">
              Needs Attention
            </span>
          )}
          <button
            onClick={handleDelete}
            className="text-xs bg-red-100 text-red-700 px-3 py-1 rounded-full hover:bg-red-200 transition"
          >
            Delete
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            text={msg.text}
            sender={msg.sender}
            timestamp={msg.created_at}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Reply input */}
      <div className="border-t p-3 bg-white flex gap-2">
        <input
          type="text"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Reply as Katlyn..."
          className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
        />
        <button
          onClick={handleSend}
          disabled={sending || !reply.trim()}
          className="bg-pink-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-pink-600 transition disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  );
}

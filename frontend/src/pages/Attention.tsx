import { useState, useEffect } from 'react';
import { getConversations } from '../api/client';
import ConversationList from '../components/ConversationList';
import ChatView from '../components/ChatView';

export default function Attention() {
  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | undefined>();

  const load = async () => {
    const convs = await getConversations('requires_human');
    setConversations(convs);
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex h-[calc(100vh-53px)]">
      <div className="w-80 border-r bg-white flex flex-col">
        <div className="p-3 border-b">
          <h2 className="text-sm font-semibold text-red-600">
            Requires Attention ({conversations.length})
          </h2>
        </div>
        <ConversationList
          conversations={conversations}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </div>
      <div className="flex-1">
        {selectedId ? (
          <ChatView conversationId={selectedId} onUpdate={load} />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-400">
            {conversations.length === 0
              ? 'No conversations need attention'
              : 'Select a conversation'}
          </div>
        )}
      </div>
    </div>
  );
}

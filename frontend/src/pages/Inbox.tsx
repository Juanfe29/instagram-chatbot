import { useState, useEffect } from 'react';
import { getConversations } from '../api/client';
import ConversationList from '../components/ConversationList';
import ChatView from '../components/ChatView';

export default function Inbox() {
  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | undefined>();
  const [filter, setFilter] = useState<string>('all');

  const load = async () => {
    const convs = await getConversations(filter);
    setConversations(convs);
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [filter]);

  const filters = [
    { value: 'all', label: 'All' },
    { value: 'requires_human', label: 'Needs Attention' },
    { value: 'ai_active', label: 'AI Active' },
  ];

  return (
    <div className="flex h-[calc(100vh-53px)]">
      {/* Sidebar */}
      <div className="w-80 border-r bg-white flex flex-col">
        <div className="p-3 border-b flex gap-1">
          {filters.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`text-xs px-3 py-1.5 rounded-full transition ${
                filter === f.value
                  ? 'bg-pink-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <ConversationList
          conversations={conversations}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </div>

      {/* Chat */}
      <div className="flex-1">
        {selectedId ? (
          <ChatView conversationId={selectedId} onUpdate={load} onDeleted={() => { setSelectedId(undefined); load(); }} />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-400">
            Select a conversation
          </div>
        )}
      </div>
    </div>
  );
}

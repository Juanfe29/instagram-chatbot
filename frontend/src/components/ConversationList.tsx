interface Conversation {
  id: number;
  username: string;
  follower_count: number;
  requires_human: number;
  ai_muted: number;
  last_message?: string;
  last_message_at?: string;
  updated_at: string;
}

interface ConversationListProps {
  conversations: Conversation[];
  selectedId?: number;
  onSelect: (id: number) => void;
}

function StatusChip({ conversation }: { conversation: Conversation }) {
  if (conversation.requires_human) {
    return (
      <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">
        Needs Attention
      </span>
    );
  }
  if (conversation.ai_muted) {
    return (
      <span className="text-xs bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full">
        Human
      </span>
    );
  }
  return (
    <span className="text-xs bg-green-100 text-green-600 px-2 py-0.5 rounded-full">
      AI Active
    </span>
  );
}

export default function ConversationList({
  conversations,
  selectedId,
  onSelect,
}: ConversationListProps) {
  if (conversations.length === 0) {
    return (
      <div className="p-6 text-center text-gray-400 text-sm">
        No conversations yet
      </div>
    );
  }

  return (
    <div className="overflow-y-auto">
      {conversations.map((conv) => (
        <button
          key={conv.id}
          onClick={() => onSelect(conv.id)}
          className={`w-full text-left px-4 py-3 border-b hover:bg-gray-50 transition ${
            selectedId === conv.id ? 'bg-pink-50 border-l-2 border-l-pink-500' : ''
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="font-medium text-sm">@{conv.username || 'unknown'}</span>
            <StatusChip conversation={conv} />
          </div>
          {conv.last_message && (
            <p className="text-xs text-gray-500 truncate">{conv.last_message}</p>
          )}
          <p className="text-xs text-gray-400 mt-1">
            {new Date(conv.updated_at + 'Z').toLocaleDateString()}
          </p>
        </button>
      ))}
    </div>
  );
}

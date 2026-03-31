interface MessageBubbleProps {
  text: string;
  sender: 'user' | 'ai' | 'human';
  timestamp: string;
}

export default function MessageBubble({ text, sender, timestamp }: MessageBubbleProps) {
  const isUser = sender === 'user';
  const time = new Date(timestamp + 'Z').toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className={`flex ${isUser ? 'justify-start' : 'justify-end'} mb-3`}>
      <div
        className={`max-w-[70%] rounded-2xl px-4 py-2 ${
          isUser
            ? 'bg-gray-200 text-gray-900'
            : sender === 'ai'
              ? 'bg-pink-500 text-white'
              : 'bg-blue-500 text-white'
        }`}
      >
        {!isUser && (
          <div className="text-xs opacity-75 mb-1">
            {sender === 'ai' ? 'AI' : 'Katlyn'}
          </div>
        )}
        <p className="text-sm whitespace-pre-wrap">{text}</p>
        <div className={`text-xs mt-1 ${isUser ? 'text-gray-500' : 'opacity-75'}`}>
          {time}
        </div>
      </div>
    </div>
  );
}

// components/chat/message-item.tsx
import { Message } from '../../lib/types';
import { Avatar } from '../ui/avatar';
import { formatTime } from '../../lib/utils';

interface MessageItemProps {
  message: Message;
  isOwn: boolean;
}

export function MessageItem({ message, isOwn }: MessageItemProps) {
  // Handle both sender object and sender_username fields
  const senderName = message.sender?.username || message.sender_username || 'Unknown';
  const senderEmail = message.sender?.email || message.sender_email || '';

  return (
    <div className={`flex items-start space-x-3 ${isOwn ? 'flex-row-reverse space-x-reverse' : ''}`}>
      {!isOwn && (
        <Avatar 
          fallback={senderName}
          className="h-8 w-8"
        />
      )}
      
      <div className={`max-w-[70%] ${isOwn ? 'text-right' : ''}`}>
        {!isOwn && (
          <p className="text-xs text-muted-foreground mb-1">
            {senderName}
          </p>
        )}
        
        <div
          className={`rounded-lg px-4 py-2 ${
            isOwn
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted'
          }`}
        >
          <p className="text-sm">{message.content}</p>
        </div>
        
        <p className="text-xs text-muted-foreground mt-1">
          {formatTime(message.created_at)}
        </p>
      </div>
    </div>
  );
}
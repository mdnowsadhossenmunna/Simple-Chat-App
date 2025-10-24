import { Conversation } from '../../lib/types';
import { Avatar } from '../ui/avatar';
import { formatTime, formatDate } from '../../lib/utils';
import { useAuthStore } from '../../store/auth-store';

interface ConversationItemProps {
  conversation: Conversation;
  isSelected: boolean;
  onSelect: (conversation: Conversation) => void;
}

export function ConversationItem({ conversation, isSelected, onSelect }: ConversationItemProps) {
  const { user: currentUser } = useAuthStore();

  const getDisplayName = () => {
    if (conversation.is_group && conversation.name) {
      return conversation.name;
    }
    
    const otherMembers = conversation.members.filter(member => member.id !== currentUser?.id);
    if (otherMembers.length === 1) {
      return otherMembers[0].username;
    }
    
    return otherMembers.map(member => member.username).join(', ');
  };

  const getAvatarFallback = () => {
    if (conversation.is_group) {
      return conversation.name || 'Group';
    }
    
    const otherMembers = conversation.members.filter(member => member.id !== currentUser?.id);
    return otherMembers[0]?.username || 'U';
  };

  return (
    <div
      className={`flex items-center p-4 cursor-pointer hover:bg-accent transition-colors ${
        isSelected ? 'bg-accent border-r-2 border-primary' : ''
      }`}
      onClick={() => onSelect(conversation)}
    >
      <Avatar
        fallback={getAvatarFallback()}
        className="h-12 w-12"
      />
      <div className="ml-3 flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm truncate">
            {getDisplayName()}
          </h3>
          {conversation.last_message_at && (
            <span className="text-xs text-muted-foreground">
              {formatTime(conversation.last_message_at)}
            </span>
          )}
        </div>
        <p className="text-sm text-muted-foreground truncate">
          {conversation.last_message || 'No messages yet'}
        </p>
        <div className="flex items-center justify-between mt-1">
          <span className="text-xs text-muted-foreground">
            {conversation.member_count} members
          </span>
          {conversation.unread_count && conversation.unread_count > 0 && (
            <span className="bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
              {conversation.unread_count}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
// app/chat/[id]/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useMessages } from '@/hooks/use-messages';
import { useSocket } from '@/hooks/use-socket';
import { MessageList } from '@/components/chat/message-list';
import { MessageInput } from '@/components/chat/message-input';
import { ArrowLeft, Users } from 'lucide-react'; // Added Users icon
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api'; // Add this import
import { Conversation } from '@/lib/types'; // Add this import

export default function ConversationPage() {
  const params = useParams();
  const router = useRouter();
  const conversationId = params.id as string;
  const { user } = useAuthStore();
  const { messages, addMessage, loading, hasMore, fetchMore } = useMessages(conversationId);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null); // Add conversation state
  const [conversationLoading, setConversationLoading] = useState(true); // Add loading state

  // Fetch conversation details
  useEffect(() => {
    const fetchConversation = async () => {
      if (!conversationId) return;
      
      try {
        setConversationLoading(true);
        const response = await apiClient.getConversation(conversationId);
        setConversation(response.conversation);
      } catch (error) {
        console.error('Failed to fetch conversation:', error);
      } finally {
        setConversationLoading(false);
      }
    };

    fetchConversation();
  }, [conversationId]);

  const { joinConversation, leaveConversation, sendMessage, startTyping, stopTyping } = useSocket({
    onNewMessage: (message) => {
      if (message.conversation_id === conversationId) {
        addMessage(message);
      }
    },
    onUserTyping: (data) => {
      if (data.userId !== user?.id) {
        setTypingUsers(prev => {
          const updated = prev.filter(email => email !== data.userEmail);
          return [...updated, data.userEmail];
        });
      }
    },
    onUserStopTyping: (data) => {
      setTypingUsers(prev => prev.filter(email => email !== data.userEmail));
    },
    onConversationUpdated: (data) => {
      // Refresh conversation data when updated
      if (data.conversationId === conversationId && conversation) {
        setConversation(prev => prev ? {
          ...prev,
          last_message: data.lastMessage || prev.last_message,
          last_message_at: data.lastMessageAt || prev.last_message_at,
        } : null);
      }
    },
  });

  useEffect(() => {
    if (conversationId) {
      joinConversation(conversationId);
    }

    return () => {
      if (conversationId) {
        leaveConversation(conversationId);
      }
    };
  }, [conversationId, joinConversation, leaveConversation]);

  const handleSendMessage = (content: string) => {
    sendMessage(conversationId, content);
  };

  const handleTypingStart = () => {
    startTyping(conversationId);
  };

  const handleTypingStop = () => {
    stopTyping(conversationId);
  };

  // Get display name using the same logic as ConversationItem
  const getDisplayName = () => {
    if (!conversation) return 'Loading...';
    
    if (conversation.is_group && conversation.name) {
      return conversation.name;
    }
    
    const otherMembers = conversation.members.filter(member => member.id !== user?.id);
    if (otherMembers.length === 1) {
      return otherMembers[0].username;
    }
    
    return otherMembers.map(member => member.username).join(', ');
  };

  // Get subtitle information
  const getSubtitle = () => {
    if (!conversation) return `${messages.length} messages`;
    
    if (conversation.is_group) {
      const memberCount = conversation.member_count || conversation.members.length;
      return `${memberCount} members • ${messages.length} messages`;
    } else {
      const otherUser = conversation.members.find(member => member.id !== user?.id);
      const status = otherUser?.status || 'offline';
      return `${status === 'online' ? 'Online' : 'Offline'} • ${messages.length} messages`;
    }
  };

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <div className="border-b bg-background p-4">
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push('/chat')}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          
          {/* Group icon for group chats */}
          {conversation?.is_group && (
            <div className="flex items-center justify-center h-8 w-8 rounded-full bg-primary/10">
              <Users className="h-4 w-4 text-primary" />
            </div>
          )}
          
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold truncate">
              {getDisplayName()}
            </h2>
            <p className="text-sm text-muted-foreground truncate">
              {getSubtitle()}
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <MessageList
        messages={messages}
        typingUsers={typingUsers}
        currentUserId={user?.id || ''}
        hasMore={hasMore}
        onLoadMore={fetchMore}
        loading={loading}
      />

      {/* Input */}
      <MessageInput
        onSendMessage={handleSendMessage}
        onTypingStart={handleTypingStart}
        onTypingStop={handleTypingStop}
      />
    </div>
  );
}
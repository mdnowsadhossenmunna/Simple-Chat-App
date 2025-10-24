// hooks/use-conversations.ts
import { useState, useEffect } from 'react';
import { Conversation, Message } from '../lib/types';
import { apiClient } from '../lib/api';
import { useSocket } from './use-socket';
import { useAuthStore } from '../store/auth-store';

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuthStore();

  const fetchConversations = async () => {
    try {
      setLoading(true);
      const response = await apiClient.getConversations();
      setConversations(response.conversations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch conversations');
    } finally {
      setLoading(false);
    }
  };
  // Handle new conversation created
  const handleConversationCreated = (newConversation: Conversation) => {
    setConversations(prev => {
      // Check if conversation already exists
      const exists = prev.some(conv => conv.id === newConversation.id);
      if (exists) {
        return prev;
      }
      // Add new conversation to the top
      return [newConversation, ...prev];
    });
  };
  // Handle conversation updates (new messages, etc.)
  const handleConversationUpdated = (data: {
    conversationId: string;
    type: string;
    lastMessage?: string;
    lastMessageAt?: string;
  }) => {
    setConversations(prev => {
      const updatedConversations = prev.map(conv => {
        if (conv.id === data.conversationId) {
          return {
            ...conv,
            last_message: data.lastMessage || conv.last_message,
            last_message_at: data.lastMessageAt || conv.last_message_at,
            updated_at: data.lastMessageAt || conv.updated_at,
          };
        }
        return conv;
      });

      // Move updated conversation to top
      const updatedIndex = updatedConversations.findIndex(
        conv => conv.id === data.conversationId
      );
      if (updatedIndex > 0) {
        const [updatedConv] = updatedConversations.splice(updatedIndex, 1);
        updatedConversations.unshift(updatedConv);
      }

      return updatedConversations;
    });
  };

  // Handle new messages (for individual message updates)
  const handleNewMessage = (message: Message) => {
    handleConversationUpdated({
      conversationId: message.conversation_id,
      type: 'new_message',
      lastMessage: message.content,
      lastMessageAt: message.created_at,
    });
  };

  // Handle member added to group
  const handleMemberAdded = (data: { conversationId: string; member: any }) => {
    setConversations(prev =>
      prev.map(conv => {
        if (conv.id === data.conversationId) {
          return {
            ...conv,
            members: [...conv.members, data.member],
            member_count: (conv.member_count || 0) + 1,
          };
        }
        return conv;
      })
    );
  };

  // Use socket for real-time updates
  useSocket({
    onNewMessage: handleNewMessage,
    onMemberAdded: handleMemberAdded,
    onConversationCreated: handleConversationCreated,
    onConversationUpdated: handleConversationUpdated,
  });

  useEffect(() => {
    fetchConversations();
  }, []);

  const addConversation = (conversation: Conversation) => {
    setConversations(prev => [conversation, ...prev]);
  };

  const updateConversation = (updatedConversation: Conversation) => {
    setConversations(prev =>
      prev.map(conv =>
        conv.id === updatedConversation.id ? updatedConversation : conv
      )
    );
  };

  return {
    conversations,
    loading,
    error,
    refetch: fetchConversations,
    addConversation,
    updateConversation,
  };
}
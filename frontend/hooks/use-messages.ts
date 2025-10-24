// hooks/use-messages.ts
import { useState, useEffect, useRef } from "react";
import { Message } from "../lib/types";
import { apiClient } from "../lib/api";

export function useMessages(conversationId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const loadingRef = useRef(false);
  const messageIdsRef = useRef<Set<string>>(new Set());

  // Helper function to deduplicate messages
  const deduplicateMessages = (newMessages: Message[]): Message[] => {
    const uniqueMessages: Message[] = [];
    const newIds = new Set<string>();

    for (const message of newMessages) {
      if (!messageIdsRef.current.has(message.id) && !newIds.has(message.id)) {
        uniqueMessages.push(message);
        newIds.add(message.id);
        messageIdsRef.current.add(message.id);
      }
    }

    return uniqueMessages;
  };

  const fetchMessages = async (reset = false) => {
    if (!conversationId || loadingRef.current) return;

    try {
      loadingRef.current = true;
      setLoading(true);
      const currentPage = reset ? 1 : page;
      
      console.log(`🔄 Fetching page ${currentPage} for conversation ${conversationId}`);
      
      const response = await apiClient.getMessages(
        conversationId,
        currentPage,
        10
      );

      console.log(`✅ Loaded page ${currentPage}:`, {
        messagesCount: response.messages.length,
        hasMore: response.pagination.hasMore,
        totalMessages: response.pagination.total
      });

      const deduplicatedMessages = deduplicateMessages(response.messages);

      if (reset) {
        // First page — replace messages entirely and reset ID tracking
        messageIdsRef.current.clear();
        deduplicatedMessages.forEach(msg => messageIdsRef.current.add(msg.id));
        setMessages(deduplicatedMessages);
        setHasMore(response.pagination.hasMore);
        setPage(2);
      } else {
        // Fetching older messages → prepend them at the top
        if (deduplicatedMessages.length > 0) {
          setMessages((prev) => [...deduplicatedMessages, ...prev]);
          setHasMore(response.pagination.hasMore);
          setPage((prev) => prev + 1);
        } else {
          console.log('⚠️ No new messages to add - possible duplicate prevention');
        }
      }
    } catch (err) {
      console.error('❌ Error fetching messages:', err);
      setError(err instanceof Error ? err.message : "Failed to fetch messages");
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    if (conversationId) {
      // Reset everything when conversation changes
      setMessages([]);
      setPage(1);
      setHasMore(true);
      messageIdsRef.current.clear();
      fetchMessages(true);
    }
  }, [conversationId]);

  const addMessage = (message: Message) => {
    // Check for duplicates before adding real-time message
    if (!messageIdsRef.current.has(message.id)) {
      messageIdsRef.current.add(message.id);
      setMessages((prev) => [...prev, message]);
    }
  };

  const fetchMore = async () => {
    await fetchMessages(false);
  };

  return {
    messages,
    loading,
    error,
    hasMore,
    fetchMore,
    addMessage,
  };
}
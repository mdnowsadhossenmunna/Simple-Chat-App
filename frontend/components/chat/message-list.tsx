// components/chat/message-list.tsx
'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { Message } from '../../lib/types';
import { MessageItem } from './message-item';
import { TypingIndicator } from './typing-indicator';

interface MessageListProps {
  messages: Message[];
  typingUsers: string[];
  currentUserId: string;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loading?: boolean;
}

export function MessageList({
  messages,
  typingUsers,
  currentUserId,
  hasMore,
  onLoadMore,
  loading,
}: MessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const lastMessageIdRef = useRef<string>('');
  const scrollHeightBeforeLoadRef = useRef<number>(0);
  
  // Refs to prevent multiple rapid calls
  const hasMoreRef = useRef(hasMore);
  const onLoadMoreRef = useRef(onLoadMore);
  const isLoadingMoreRef = useRef(false);
  const lastLoadTimeRef = useRef(0);
  const scrollTimerRef = useRef<NodeJS.Timeout>(null);

  // Update refs when props change
  useEffect(() => {
    hasMoreRef.current = hasMore;
    onLoadMoreRef.current = onLoadMore;
  }, [hasMore, onLoadMore]);

  // Update loading ref
  useEffect(() => {
    isLoadingMoreRef.current = isLoadingMore;
  }, [isLoadingMore]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior });
    }
  }, []);

  // Auto-scroll to bottom on new messages when near bottom
  useEffect(() => {
    const currentLastMessageId = messages.length > 0 ? messages[messages.length - 1]?.id : '';
    const isNewMessage = currentLastMessageId !== lastMessageIdRef.current;
    lastMessageIdRef.current = currentLastMessageId;

    if (initialLoad && messages.length > 0) {
      // Initial load - scroll to bottom immediately
      setTimeout(() => {
        scrollToBottom('auto');
        setInitialLoad(false);
      }, 100);
    } else if (isNewMessage && isNearBottom) {
      // New message received and user is near bottom - scroll to bottom
      scrollToBottom();
    }
  }, [messages, initialLoad, isNearBottom, scrollToBottom]);

  const handleLoadMore = useCallback(async () => {
    // Prevent multiple simultaneous loads
    if (!hasMoreRef.current || isLoadingMoreRef.current || !onLoadMoreRef.current) {
      return;
    }

    // Throttle: prevent loading too frequently (min 500ms between loads)
    const now = Date.now();
    if (now - lastLoadTimeRef.current < 500) {
      return;
    }

    // Save current scroll position and height before loading
    const container = containerRef.current;
    if (container) {
      scrollHeightBeforeLoadRef.current = container.scrollHeight;
    }

    setIsLoadingMore(true);
    isLoadingMoreRef.current = true;
    lastLoadTimeRef.current = now;

    try {
      await onLoadMoreRef.current();
    } finally {
      setIsLoadingMore(false);
      isLoadingMoreRef.current = false;
      
      // Restore scroll position after new messages are loaded
      setTimeout(() => {
        if (container) {
          const newScrollHeight = container.scrollHeight;
          const scrollDifference = newScrollHeight - scrollHeightBeforeLoadRef.current;
          container.scrollTop = scrollDifference;
        }
      }, 0);
    }
  }, []);

  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const scrollTop = container.scrollTop;
    const scrollHeight = container.scrollHeight;
    const clientHeight = container.clientHeight;
    
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    const distanceFromTop = scrollTop;
    
    setIsNearBottom(distanceFromBottom < 100);

    // Clear any existing timer
    if (scrollTimerRef.current) {
      clearTimeout(scrollTimerRef.current);
    }

    // Use debouncing to prevent multiple rapid calls
    scrollTimerRef.current = setTimeout(() => {
      // Load more when scrolled to top (or very close to top)
      if (distanceFromTop <= 100 && hasMoreRef.current && !isLoadingMoreRef.current && !loading) {
        console.log('Triggering load more...');
        handleLoadMore();
      }
    }, 150); // 150ms debounce delay
  }, [loading, handleLoadMore]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  // Create unique keys for messages to prevent duplicates
  const getMessageKey = (message: Message, index: number) => {
    return `${message.id}_${index}_${message.created_at}`;
  };

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0"
    >
      {/* Loading indicator for infinite scroll */}
      {(isLoadingMore) && (
        <div className="text-center py-2">
          <div className="inline-flex items-center space-x-2 text-sm text-muted-foreground">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
            <span>Loading older messages...</span>
          </div>
        </div>
      )}

      {/* Initial loading indicator */}
      {loading && !isLoadingMore && (
        <div className="text-center py-2">
          <div className="inline-flex items-center space-x-2 text-sm text-muted-foreground">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
            <span>Loading messages...</span>
          </div>
        </div>
      )}

      {/* Messages in chronological order - oldest at top, newest at bottom */}
      {messages.map((message, index) => (
        <MessageItem
          key={getMessageKey(message, index)}
          message={message}
          isOwn={message.sender_id === currentUserId}
        />
      ))}

      {typingUsers.length > 0 && (
        <TypingIndicator userEmails={typingUsers} />
      )}

      {/* Invisible element at the bottom for scrolling */}
      <div ref={messagesEndRef} />
    </div>
  );
}
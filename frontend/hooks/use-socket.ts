import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useAuthStore } from "../store/auth-store";
import { Conversation, Message } from "../lib/types";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";

interface SocketEventCallbacks {
  onNewMessage?: (message: Message) => void;
  onMessagesRead?: (data: { userId: string; conversationId: string }) => void;
  onUserTyping?: (data: { userId: string; userEmail: string }) => void;
  onUserStopTyping?: (data: { userId: string; userEmail: string }) => void;
  onMemberAdded?: (data: { conversationId: string; member: any }) => void;
  onConversationCreated?: (conversation: Conversation) => void;
  onConversationUpdated?: (data: {
    conversationId: string;
    type: string;
    lastMessage?: string;
    lastMessageAt?: string;
  }) => void;
}

export function useSocket(callbacks: SocketEventCallbacks = {}) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const { token, user } = useAuthStore();
  const callbacksRef = useRef(callbacks);

  // Update callbacks ref when callbacks change
  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  useEffect(() => {
    if (!token || !user) return;

    socketRef.current = io(SOCKET_URL, {
      auth: { token },
    });

    socketRef.current.on("connect", () => {
      setIsConnected(true);
      console.log("Socket connected");
    });

    socketRef.current.on("disconnect", () => {
      setIsConnected(false);
      console.log("Socket disconnected");
    });

    // Event listeners
    if (callbacksRef.current.onNewMessage) {
      socketRef.current.on("new_message", callbacksRef.current.onNewMessage);
    }

    if (callbacksRef.current.onMessagesRead) {
      socketRef.current.on(
        "messages_read",
        callbacksRef.current.onMessagesRead
      );
    }

    if (callbacksRef.current.onUserTyping) {
      socketRef.current.on("user_typing", callbacksRef.current.onUserTyping);
    }

    if (callbacksRef.current.onUserStopTyping) {
      socketRef.current.on(
        "user_stop_typing",
        callbacksRef.current.onUserStopTyping
      );
    }

    if (callbacksRef.current.onMemberAdded) {
      socketRef.current.on("member_added", callbacksRef.current.onMemberAdded);
    }
    if (callbacksRef.current.onConversationCreated) {
      socketRef.current.on(
        "conversation_created",
        callbacksRef.current.onConversationCreated
      );
    }

    if (callbacksRef.current.onConversationUpdated) {
      socketRef.current.on(
        "conversation_updated",
        callbacksRef.current.onConversationUpdated
      );
    }

    return () => {
      socketRef.current?.disconnect();
    };
  }, [token, user]);

  const joinConversation = (conversationId: string) => {
    socketRef.current?.emit("join_conversation", conversationId);
  };

  const leaveConversation = (conversationId: string) => {
    socketRef.current?.emit("leave_conversation", conversationId);
  };

  const sendMessage = (
    conversationId: string,
    content: string,
    attachments: any[] = []
  ) => {
    socketRef.current?.emit("send_message", {
      conversationId,
      content,
      attachments,
    });
  };

  const startTyping = (conversationId: string) => {
    socketRef.current?.emit("typing_start", conversationId);
  };

  const stopTyping = (conversationId: string) => {
    socketRef.current?.emit("typing_stop", conversationId);
  };

  return {
    isConnected,
    joinConversation,
    leaveConversation,
    sendMessage,
    startTyping,
    stopTyping,
  };
}

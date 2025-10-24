import { useAuthStore } from '../store/auth-store';
import { User, Conversation, Message, AuthResponse, ApiResponse } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

class ApiClient {
  private getToken(): string | null {
    return useAuthStore.getState().token;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    };

    const response = await fetch(`${API_URL}${endpoint}`, config);
    
    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`);
    }

    return response.json();
  }

  // Auth endpoints
  async login(email: string, password: string): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async register(username: string, email: string, password: string): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    });
  }

  // Conversation endpoints
  async getConversations(): Promise<{ conversations: Conversation[] }> {
    return this.request<{ conversations: Conversation[] }>('/chat/conversations');
  }

  async getConversation(id: string): Promise<{ conversation: Conversation }> {
    return this.request<{ conversation: Conversation }>(`/chat/conversations/${id}`);
  }

  async createConversation(userId: string): Promise<{ conversation: Conversation }> {
    return this.request<{ conversation: Conversation }>('/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  async createGroupConversation(name: string, userIds: string[]): Promise<{ conversation: Conversation }> {
    return this.request<{ conversation: Conversation }>('/chat/conversations/group', {
      method: 'POST',
      body: JSON.stringify({ name, userIds }),
    });
  }

// lib/api.ts - Update getMessages to use proper pagination
async getMessages(conversationId: string, page = 1, limit = 8): Promise<{ 
  messages: Message[]; 
  pagination: { page: number; limit: number; hasMore: boolean, total: number } 
}> {
  return this.request(`/chat/conversations/${conversationId}/messages?page=${page}&limit=${limit}`);
}

  async markMessagesAsRead(conversationId: string): Promise<{ message: string }> {
    return this.request(`/chat/conversations/${conversationId}/read`, {
      method: 'POST',
    });
  }

  async addMemberToConversation(conversationId: string, userId: string): Promise<{ message: string }> {
    return this.request(`/chat/conversations/${conversationId}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  // lib/api.ts - Add this method to the ApiClient class

async getAvailableUsers(search?: string): Promise<{ users: User[]; total: number }> {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  return this.request<{ users: User[]; total: number }>(`/chat/users${query}`);
}
}

export const apiClient = new ApiClient();
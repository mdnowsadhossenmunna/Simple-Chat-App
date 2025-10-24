export interface User {
  id: string;
  username: string;
  email: string;
  status?: 'online' | 'offline';
  created_at?: string;
}

export interface Conversation {
  id: string;
  name?: string;
  is_group: boolean;
  created_at: string;
  updated_at: string;
  last_message?: string;
  last_message_at?: string;
  member_count?: number;
  members: User[];
  unread_count?: number;
}


export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  attachments: any[];
  status: string;
  created_at: string;
  sender_username?: string;
  sender_email?: string;
  sender: User;
  read_by?: string[];
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}
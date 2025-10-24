// app/chat/new-conversation/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { User } from '../../../lib/types';
import { apiClient } from '../../../lib/api';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { ArrowLeft, Users, UserPlus, Search } from 'lucide-react';
import { useAuthStore } from '../../../store/auth-store'; // Add this import

export default function NewConversationPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [groupName, setGroupName] = useState('');
  const [creating, setCreating] = useState(false);
  const router = useRouter();
  const { user: currentUser } = useAuthStore(); // Get current user

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await apiClient.getAvailableUsers(search);
      // Filter out current user from the list
      const filteredUsers = response.users.filter(user => user.id !== currentUser?.id);
      setUsers(filteredUsers);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [search]);

  const toggleUserSelection = (user: User) => {
    setSelectedUsers(prev => {
      const isSelected = prev.find(u => u.id === user.id);
      if (isSelected) {
        return prev.filter(u => u.id !== user.id);
      } else {
        return [...prev, user];
      }
    });
  };

  const createPrivateConversation = async (user: User) => {
    try {
      setCreating(true);
      const response = await apiClient.createConversation(user.id);
      router.push(`/chat/${response.conversation.id}`);
    } catch (error) {
      console.error('Error creating conversation:', error);
      alert('Failed to create conversation. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const createGroupConversation = async () => {
    if (!groupName.trim()) {
      alert('Please enter a group name');
      return;
    }
    
    if (selectedUsers.length < 2) {
      alert('Please select at least 2 users for a group');
      return;
    }

    try {
      setCreating(true);
      const userIds = selectedUsers.map(user => user.id);
      const response = await apiClient.createGroupConversation(groupName, userIds);
      router.push(`/chat/${response.conversation.id}`);
    } catch (error) {
      console.error('Error creating group conversation:', error);
      alert('Failed to create group. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const isUserSelected = (userId: string) => {
    return selectedUsers.some(user => user.id === userId);
  };

  // Determine which mode we're in
  const isGroupMode = selectedUsers.length > 0;
  const canCreateGroup = selectedUsers.length >= 2 && groupName.trim();

  return (
    <div className="h-screen flex">
      {/* Sidebar */}
      <div className="w-80 border-r bg-background flex flex-col">
        <div className="p-4 border-b">
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.back()}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-xl font-semibold">New Conversation</h1>
          </div>
        </div>

        {/* Selected Users for Group - ALWAYS SHOW WHEN IN GROUP MODE */}
        {isGroupMode && (
          <div className="p-4 border-b">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-medium">
                {selectedUsers.length === 1 ? 'Start Conversation' : `Create Group (${selectedUsers.length})`}
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedUsers([]);
                  setGroupName('');
                }}
              >
                Clear
              </Button>
            </div>
            
            {/* Show selected users list */}
            <div className="mb-3 space-y-2 max-h-32 overflow-y-auto">
              {selectedUsers.map(user => (
                <div key={user.id} className="flex items-center justify-between p-2 bg-accent rounded text-sm">
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-primary rounded-full flex items-center justify-center text-xs text-primary-foreground">
                      {user.username.charAt(0).toUpperCase()}
                    </div>
                    <span>{user.username}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleUserSelection(user)}
                    className="h-6 w-6 p-0"
                  >
                    ×
                  </Button>
                </div>
              ))}
            </div>

            {/* Group name input - only show when 2+ users selected */}
            {selectedUsers.length >= 2 && (
              <div className="space-y-2">
                <Input
                  placeholder="Enter group name"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className="mb-2"
                />
                <Button
                  className="w-full"
                  onClick={createGroupConversation}
                  disabled={!canCreateGroup || creating}
                >
                  <Users className="h-4 w-4 mr-2" />
                  {creating ? 'Creating...' : 'Create Group'}
                </Button>
              </div>
            )}

            {/* Single user selected - show private chat button */}
            {selectedUsers.length === 1 && (
              <Button
                className="w-full"
                onClick={() => createPrivateConversation(selectedUsers[0])}
                disabled={creating}
              >
                <UserPlus className="h-4 w-4 mr-2" />
                {creating ? 'Creating...' : 'Start Conversation'}
              </Button>
            )}
          </div>
        )}

        {/* Search - ALWAYS VISIBLE */}
        <div className="p-4 border-b">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search users..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Instructions - Show when no users selected */}
        {!isGroupMode && (
          <div className="p-4 text-sm text-muted-foreground">
            <p>Select users to start a conversation or create a group.</p>
            <p className="mt-1">• Click "Message" for 1-on-1 chat</p>
            <p>• Select multiple users for group chat</p>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        <div className="p-6">
          <Card>
            <CardHeader>
              <CardTitle>Available Users</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : users.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No users found
                </div>
              ) : (
                <div className="space-y-2">
                  {users.map(user => (
                    <div
                      key={user.id}
                      className={`flex items-center justify-between p-3 border rounded-lg transition-colors ${
                        isUserSelected(user.id) ? 'bg-accent border-primary' : 'hover:bg-accent'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-medium">
                          {user.username.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium">{user.username}</p>
                          <p className="text-sm text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                      
                      {/* ALWAYS SHOW SELECT BUTTON */}
                      <Button
                        variant={isUserSelected(user.id) ? "default" : "outline"}
                        size="sm"
                        onClick={() => toggleUserSelection(user)}
                      >
                        {isUserSelected(user.id) ? "Selected" : "Select"}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
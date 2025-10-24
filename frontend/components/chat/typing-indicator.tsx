// components/chat/typing-indicator.tsx
interface TypingIndicatorProps {
  userEmails: string[];
}

export function TypingIndicator({ userEmails }: TypingIndicatorProps) {
  const getDisplayText = () => {
    if (userEmails.length === 1) {
      return `${userEmails[0]} is typing...`;
    } else if (userEmails.length === 2) {
      return `${userEmails[0]} and ${userEmails[1]} are typing...`;
    } else {
      return 'Several people are typing...';
    }
  };

  return (
    <div className="flex items-center space-x-2 text-sm text-muted-foreground">
      <div className="flex space-x-1">
        <div className="h-2 w-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
        <div className="h-2 w-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
        <div className="h-2 w-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
      <span>{getDisplayText()}</span>
    </div>
  );
}
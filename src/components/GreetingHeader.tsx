import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../types';

interface GreetingHeaderProps {
  greeting: string;
  onGreetingChange: (next: string) => void;
  theme: ThemeMode;
}

export const GreetingHeader = React.memo<GreetingHeaderProps>(
  ({ greeting, onGreetingChange, theme }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [draft, setDraft] = useState(greeting);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
      if (isEditing) {
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }, [isEditing]);

    const startEditing = useCallback(() => {
      setDraft(greeting);
      setIsEditing(true);
    }, [greeting]);

    const commitEdit = useCallback(() => {
      const trimmed = draft.trim();
      onGreetingChange(trimmed.length > 0 ? trimmed : 'Merry Christmas');
      setIsEditing(false);
    }, [draft, onGreetingChange]);

    const cancelEdit = useCallback(() => {
      setDraft(greeting);
      setIsEditing(false);
    }, [greeting]);

    const handleKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitEdit();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          cancelEdit();
        }
      },
      [cancelEdit, commitEdit],
    );

    return (
      <header className="greeting-overlay">
        {isEditing ? (
          <input
            ref={inputRef}
            type="text"
            maxLength={40}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={handleKeyDown}
            className={`greeting-input greeting-input--${theme}`}
            aria-label="Edit greeting title"
          />
        ) : (
          <button
            type="button"
            onClick={startEditing}
            className={`greeting-title greeting-title--${theme}`}
            title="Click to customize greeting"
            aria-label={`Greeting: ${greeting}. Click to edit.`}
          >
            <span>{greeting}</span>
            <svg
              className="greeting-edit-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          </button>
        )}
      </header>
    );
  },
);

GreetingHeader.displayName = 'GreetingHeader';

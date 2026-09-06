'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface FlashcardProps {
  front: string;
  back: string;
  reading?: string;
  onResult: (result: 'correct' | 'incorrect' | 'hard' | 'easy') => void;
}

export function Flashcard({ front, back, reading, onResult }: FlashcardProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  return (
    <div className="max-w-md mx-auto">
      <Card
        className="p-8 text-center cursor-pointer min-h-[200px] flex flex-col items-center justify-center"
        onClick={() => setIsFlipped(!isFlipped)}
      >
        {!isFlipped ? (
          <>
            <p className="text-4xl font-bold mb-2">{front}</p>
            <p className="text-sm text-[var(--color-text-muted)]">Tap to reveal</p>
          </>
        ) : (
          <>
            <p className="text-2xl font-bold mb-1">{back}</p>
            {reading && (
              <p className="text-lg text-[var(--color-primary-light)] mb-2">{reading}</p>
            )}
          </>
        )}
      </Card>

      {isFlipped && (
        <div className="flex gap-2 mt-4 justify-center">
          <Button variant="outline" size="sm" onClick={() => onResult('incorrect')}>
            ❌ Again
          </Button>
          <Button variant="outline" size="sm" onClick={() => onResult('hard')}>
            😐 Hard
          </Button>
          <Button variant="outline" size="sm" onClick={() => onResult('correct')}>
            ✅ Good
          </Button>
          <Button variant="outline" size="sm" onClick={() => onResult('easy')}>
            🎯 Easy
          </Button>
        </div>
      )}
    </div>
  );
}

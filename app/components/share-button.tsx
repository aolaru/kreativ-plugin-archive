'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';

export function ShareButton({ title }: { title: string }) {
  const [message, setMessage] = useState('');
  const [fallback, setFallback] = useState('');
  async function share() {
    setMessage('');
    setFallback('');
    const url = window.location.href.split('#')[0];
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError')
          return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Link copied.');
    } catch {
      setFallback(url);
      setMessage('Copy the link below.');
    }
  }
  return (
    <span className="share-control">
      <button onClick={share} type="button">
        <Share2 size={15} /> Share
      </button>
      <span role="status">{message}</span>
      {fallback && (
        <input
          aria-label="Link to this archive entry"
          readOnly
          value={fallback}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </span>
  );
}

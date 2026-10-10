'use client';

import { useId, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';

type Suggestion = {
  name: string;
  developer: string;
  developerSlug: string;
  slug: string;
  year: string;
  category: string;
};
export function ArchiveSearch({
  entries,
  status,
}: {
  entries: Suggestion[];
  status: 'loading' | 'ready' | 'error';
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = entries.filter((entry) =>
    words.every((word) =>
      `${entry.name} ${entry.developer} ${entry.category}`
        .toLowerCase()
        .includes(word),
    ),
  );
  const suggestions = matches.slice(0, 8);
  const resultsHref = `/browse${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`;
  const show = open && words.length > 0;
  return (
    <div
      className="archive-search-control"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <form action="/browse" role="search">
        <label htmlFor="archive-search">Search the archive</label>
        <div className="search-box">
          <Search size={20} />
          <input
            ref={input}
            id="archive-search"
            name="q"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(-1);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Plugin, developer, or type"
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={show}
            aria-controls={show ? listId : undefined}
            aria-activedescendant={
              show && active >= 0 && suggestions[active]
                ? `${listId}-${active}`
                : undefined
            }
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setOpen(false);
                setActive(-1);
              }
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                setOpen(true);
                if (!suggestions.length) {
                  setActive(-1);
                  return;
                }
                setActive((index) =>
                  Math.max(
                    0,
                    Math.min(
                      suggestions.length - 1,
                      index + (event.key === 'ArrowDown' ? 1 : -1),
                    ),
                  ),
                );
              }
              if (
                event.key === 'Enter' &&
                show &&
                active >= 0 &&
                suggestions[active]
              ) {
                event.preventDefault();
                const entry = suggestions[active];
                window.location.assign(
                  `/plugin/${entry.developerSlug}/${entry.slug}`,
                );
              }
            }}
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                setActive(-1);
                input.current?.focus();
              }}
            >
              <X size={17} />
            </button>
          )}
          <button
            type="submit"
            className="search-submit"
            aria-label="View search results"
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </form>
      <p className="search-help">
        Search products, developers, and instrument types. <kbd>⌘ / Ctrl K</kbd>
      </p>
      {show && (
        <div className="search-results">
          <p className="search-result-count" role="status">
            {status === 'ready'
              ? `${matches.length} matching ${matches.length === 1 ? 'entry' : 'entries'}`
              : status === 'loading'
                ? 'Loading the archive…'
                : 'Suggestions are temporarily unavailable.'}
          </p>
          <div id={listId} role="listbox" aria-label="Matching archive entries">
            {suggestions.map((entry, index) => (
              <a
                key={`${entry.developerSlug}/${entry.slug}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={active === index}
                href={`/plugin/${entry.developerSlug}/${entry.slug}`}
                onMouseEnter={() => setActive(index)}
              >
                <b>{entry.name}</b>
                <small>
                  {entry.developer} · {entry.year}
                </small>
                <ArrowRight size={15} />
              </a>
            ))}
          </div>
          <a className="search-view-all" href={resultsHref}>
            View all search results <ArrowRight size={16} />
          </a>
        </div>
      )}
    </div>
  );
}

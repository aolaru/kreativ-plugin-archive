'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import {
  blankCatalogState,
  catalogHref,
  entryHref,
  filterCatalog,
  readCatalogState,
  type CatalogEntry,
  type CatalogState,
} from '@/lib/catalog-ui';

export function CatalogBrowser({
  entries,
  initialState = blankCatalogState,
  navigation,
}: {
  entries: CatalogEntry[];
  initialState?: CatalogState;
  navigation?: React.ReactNode;
}) {
  const [state, setState] = useState(initialState);
  useEffect(() => {
    const sync = () =>
      setState(
        readCatalogState(
          Object.fromEntries(new URLSearchParams(window.location.search)),
        ),
      );
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  function change(next: CatalogState) {
    setState(next);
    window.history.replaceState(
      window.history.state,
      '',
      catalogHref(window.location.pathname, next),
    );
  }
  const matches = useMemo(
    () => filterCatalog(entries, state),
    [entries, state],
  );
  const developers = [
    ...new Map(
      entries.flatMap((entry) =>
        entry.developers
          ? [[entry.developers.slug, entry.developers.name] as const]
          : [],
      ),
    ).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const categories = [
    ...new Map(
      entries.flatMap(
        (entry) =>
          entry.product_categories?.flatMap((item) =>
            item.categories
              ? [[item.categories.slug, item.categories.name] as const]
              : [],
          ) ?? [],
      ),
    ).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const types = [
    ...new Set(
      entries
        .map((entry) => entry.product_type)
        .filter((type): type is string => !!type),
    ),
  ].sort();
  const formats = [
    ...new Set(
      entries.flatMap(
        (entry) =>
          entry.product_formats?.flatMap((item) =>
            item.formats ? [item.formats.code] : [],
          ) ?? [],
      ),
    ),
  ].sort();
  const decades = [
    ...new Set(
      entries.flatMap((entry) =>
        entry.initial_release_year === null
          ? []
          : [Math.floor(entry.initial_release_year / 10) * 10],
      ),
    ),
  ].sort();
  const filter = (key: keyof CatalogState, value: string) =>
    change({ ...state, [key]: value });
  const active = Object.entries(state).filter(
    ([key, value]) =>
      value && value !== blankCatalogState[key as keyof CatalogState],
  );
  return (
    <section
      className="catalog-browser"
      aria-label="Browse and filter archive entries"
    >
      {navigation && (
        <div className="catalog-context-navigation">{navigation}</div>
      )}
      <div className="catalog-search-row">
        <label className="catalog-search-field" htmlFor="catalog-search">
          <span>Search this collection</span>
          <div>
            <Search size={19} />
            <input
              id="catalog-search"
              value={state.q}
              placeholder="Plugin, developer, or type"
              onChange={(event) => filter('q', event.target.value)}
            />
            {state.q && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => filter('q', '')}
              >
                <X size={18} />
              </button>
            )}
          </div>
        </label>
        <label className="catalog-sort">
          Sort by
          <select
            value={state.sort}
            onChange={(event) => filter('sort', event.target.value)}
          >
            <option value="updated">Recently updated</option>
            <option value="name">Name A–Z</option>
            <option value="year-asc">Release year: oldest first</option>
            <option value="year-desc">Release year: newest first</option>
          </select>
        </label>
      </div>
      <div
        className="catalog-quick-filters"
        role="group"
        aria-label="Filter by product status"
      >
        <button
          type="button"
          aria-pressed={!state.status}
          onClick={() => filter('status', '')}
        >
          All statuses
        </button>
        {entries.some((entry) => entry.status === 'active') && (
          <button
            type="button"
            aria-pressed={state.status === 'active'}
            onClick={() => filter('status', 'active')}
          >
            Active
          </button>
        )}
        {entries.some((entry) => entry.status === 'discontinued') && (
          <button
            type="button"
            aria-pressed={state.status === 'discontinued'}
            onClick={() => filter('status', 'discontinued')}
          >
            Discontinued
          </button>
        )}
      </div>
      <details className="catalog-filter-panel">
        <summary>
          More filters{' '}
          {active.length > 0 && <span>{active.length} active</span>}
        </summary>
        <div className="browser-filters">
          <label>
            Category
            <select
              value={state.category}
              onChange={(event) => filter('category', event.target.value)}
            >
              <option value="">All categories</option>
              {categories.map(([slug, name]) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Developer
            <select
              value={state.developer}
              onChange={(event) => filter('developer', event.target.value)}
            >
              <option value="">All developers</option>
              {developers.map(([slug, name]) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Type
            <select
              value={state.type}
              onChange={(event) => filter('type', event.target.value)}
            >
              <option value="">All types</option>
              {types.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </label>
          <label>
            Format
            <select
              value={state.format}
              onChange={(event) => filter('format', event.target.value)}
            >
              <option value="">All formats</option>
              {formats.map((format) => (
                <option key={format}>{format}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              value={state.status}
              onChange={(event) => filter('status', event.target.value)}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="discontinued">Discontinued</option>
            </select>
          </label>
          <label>
            Decade
            <select
              value={state.decade}
              onChange={(event) => filter('decade', event.target.value)}
            >
              <option value="">All decades</option>
              {decades.map((decade) => (
                <option key={decade} value={decade}>
                  {decade}s
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => change({ ...blankCatalogState })}
          >
            Clear all filters
          </button>
        </div>
      </details>
      <div className="catalog-result-summary">
        <p role="status" aria-live="polite">
          {matches.length} matching {matches.length === 1 ? 'entry' : 'entries'}{' '}
          <span>of {entries.length} in this collection</span>
        </p>
      </div>
      {active.length > 0 && (
        <div className="filter-chips" aria-label="Active filters">
          {active.map(([key, value]) => (
            <button
              key={key}
              type="button"
              aria-label={`Remove ${key} filter`}
              onClick={() =>
                filter(
                  key as keyof CatalogState,
                  blankCatalogState[key as keyof CatalogState],
                )
              }
            >
              {key === 'category'
                ? (categories.find(([slug]) => slug === value)?.[1] ?? value)
                : key === 'developer'
                  ? (developers.find(([slug]) => slug === value)?.[1] ?? value)
                  : key === 'decade'
                    ? `${value}s`
                    : key === 'sort'
                      ? `Sort: ${value.replaceAll('-', ' ')}`
                      : value}
              <X size={14} />
            </button>
          ))}
        </div>
      )}
      <div className="catalog-result-list">
        {matches.length ? (
          matches.map((entry) => (
            <a
              className="catalog-result"
              key={`${entry.developers?.slug}/${entry.slug}`}
              href={entryHref(entry)}
            >
              <div>
                <h2>{entry.name}</h2>
                <p>
                  {entry.developers?.name ?? 'Developer not documented'} ·{' '}
                  {entry.product_type ?? 'Audio software'}
                </p>
              </div>
              <span className="catalog-result-year">
                {entry.initial_release_year ?? 'Year not documented'}
              </span>
              <span
                className={`status ${entry.status === 'discontinued' ? 'discontinued' : ''}`}
              >
                {entry.status === 'discontinued' ? 'Discontinued' : 'Active'}
              </span>
              <ArrowRight size={18} />
            </a>
          ))
        ) : (
          <div className="catalog-empty">
            <h2>No entries match these filters.</h2>
            <p>
              Try a broader search or remove a filter. You can also suggest a
              product that is missing from the archive.
            </p>
            <button
              className="submit-button"
              type="button"
              onClick={() => change({ ...blankCatalogState })}
            >
              Clear search and filters
            </button>
            <a className="entry-link" href="/submit">
              Submit a missing plugin <ArrowRight size={16} />
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

export type CatalogEntry = {
  id?: string;
  name: string;
  slug: string;
  product_type?: string | null;
  status: string;
  initial_release_year: number | null;
  updated_at?: string;
  developers?: { name: string; slug: string } | null;
  product_formats?: Array<{ formats?: { code: string } | null }>;
  product_categories?: Array<{
    categories?: { slug: string; name: string } | null;
  }>;
};

export const blankCatalogState = {
  q: '',
  developer: '',
  category: '',
  type: '',
  format: '',
  status: '',
  decade: '',
  sort: 'updated',
};
export type CatalogState = typeof blankCatalogState;
export type CatalogQuery = Record<string, string | string[] | undefined>;

export function readCatalogState(query: CatalogQuery): CatalogState {
  const state = { ...blankCatalogState };
  for (const key of Object.keys(state) as Array<keyof CatalogState>) {
    const value = query[key];
    state[key] =
      (Array.isArray(value) ? value[0] : value)?.slice(0, 200) ?? state[key];
  }
  if (!['active', 'discontinued', ''].includes(state.status)) state.status = '';
  if (!['updated', 'name', 'year-asc', 'year-desc'].includes(state.sort))
    state.sort = 'updated';
  if (state.decade && !/^\d{3}0$/.test(state.decade)) state.decade = '';
  return state;
}

export function catalogHref(path: string, state: CatalogState): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) {
    if (value && value !== blankCatalogState[key as keyof CatalogState])
      params.set(key, value);
  }
  return `${path}${params.size ? `?${params}` : ''}`;
}

export function filterCatalog<T extends CatalogEntry>(
  entries: T[],
  state: CatalogState,
): T[] {
  const words = state.q.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return entries
    .filter((entry) => {
      const searchable =
        `${entry.name} ${entry.developers?.name ?? ''} ${entry.product_type ?? ''}`.toLocaleLowerCase();
      const year = entry.initial_release_year;
      return (
        words.every((word) => searchable.includes(word)) &&
        (!state.developer || state.developer === entry.developers?.slug) &&
        (!state.category ||
          entry.product_categories?.some(
            (item) => item.categories?.slug === state.category,
          )) &&
        (!state.type || state.type === entry.product_type) &&
        (!state.format ||
          entry.product_formats?.some(
            (item) => item.formats?.code === state.format,
          )) &&
        (!state.status || state.status === entry.status) &&
        (!state.decade ||
          (year !== null &&
            year >= Number(state.decade) &&
            year < Number(state.decade) + 10))
      );
    })
    .sort((a, b) => {
      let order = 0;
      if (state.sort === 'year-asc' || state.sort === 'year-desc') {
        if (a.initial_release_year === null)
          return b.initial_release_year === null
            ? a.name.localeCompare(b.name)
            : 1;
        if (b.initial_release_year === null) return -1;
        order =
          (a.initial_release_year - b.initial_release_year) *
          (state.sort === 'year-desc' ? -1 : 1);
      } else if (state.sort === 'updated')
        order = (b.updated_at ?? '').localeCompare(a.updated_at ?? '');
      return order || a.name.localeCompare(b.name);
    });
}

export function entryHref(
  entry: Pick<CatalogEntry, 'slug' | 'developers'>,
): string {
  return `/plugin/${encodeURIComponent(entry.developers?.slug ?? 'unknown-developer')}/${encodeURIComponent(entry.slug)}`;
}

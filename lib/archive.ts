import { createClient } from '@supabase/supabase-js';
import { cache } from 'react';

export class ArchiveUnavailableError extends Error {
  constructor() {
    super('The archive is temporarily unavailable. Please try again.');
  }
}

function checkError(error: { code?: string } | null) {
  if (error) {
    console.error('Archive query failed', { code: error.code });
    throw new ArchiveUnavailableError();
  }
}

export type ArchiveProduct = {
  id: string;
  slug: string;
  name: string;
  product_type: string | null;
  status: 'active' | 'discontinued';
  initial_release_year: number | null;
  discontinued_year: number | null;
  short_description: string | null;
  overview: string | null;
  updated_at?: string;
  official_url: string | null;
  developers?: {
    name: string;
    slug: string;
    founded_year?: number | null;
    country?: string | null;
  } | null;
  product_versions?: Array<{
    id: string;
    version_number: string;
    release_date: string | null;
    notes: string | null;
    release_status: string;
  }>;
  product_categories?: Array<{
    categories?: { name: string; slug: string } | null;
  }>;
  product_formats?: Array<{ formats?: { code: string; name: string } | null }>;
  product_sources?: Array<{
    sources?: {
      id: string;
      title: string;
      url: string;
      publisher: string | null;
      publication_date: string | null;
      accessed_date: string | null;
      source_type: string;
      notes: string | null;
    } | null;
  }>;
  screenshots?: Array<{
    id: string;
    image_url: string;
    caption: string | null;
    source_url: string | null;
    attribution: string | null;
    sort_order: number;
  }>;
  audio_demos?: Array<{
    id: string;
    title: string;
    description: string | null;
    url: string | null;
    hosted_audio_url: string | null;
    source_type: string;
  }>;
};

function database() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new ArchiveUnavailableError();
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export const getProduct = cache(
  async (developerSlug: string, productSlug: string) => {
    const supabase = database();
    const { data, error } = await supabase
      .from('products')
      .select(
        '*, developers!inner(name, slug, founded_year, country), product_versions(*), product_categories(categories(name, slug)), product_formats(formats(code, name)), product_sources(sources(id, title, url, publisher, publication_date, accessed_date, source_type, notes)), screenshots(id, image_url, caption, source_url, attribution, sort_order), audio_demos(id, title, description, url, hosted_audio_url, source_type)',
      )
      .eq('developers.slug', developerSlug)
      .eq('slug', productSlug)
      .maybeSingle();
    checkError(error);
    return data as ArchiveProduct | null;
  },
);

export async function getProducts(
  filters: {
    status?: string;
    year?: number;
    category?: string;
    developerId?: string;
  } = {},
) {
  const supabase = database();
  if (!supabase) throw new ArchiveUnavailableError();
  if (filters.category) {
    const { data: category, error: categoryError } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', filters.category)
      .maybeSingle();
    checkError(categoryError);
    if (!category) return [] as ArchiveProduct[];
    const { data: joins, error: joinsError } = await supabase
      .from('product_categories')
      .select('product_id')
      .eq('category_id', category.id);
    checkError(joinsError);
    const ids = joins?.map((item) => item.product_id) ?? [];
    if (!ids.length) return [] as ArchiveProduct[];
    const { data, error } = await supabase
      .from('products')
      .select(
        '*, developers(name, slug), product_formats(formats(code, name)), product_categories(categories(name, slug))',
      )
      .in('id', ids)
      .order('initial_release_year', { ascending: false });
    checkError(error);
    return (data ?? []) as ArchiveProduct[];
  }
  let query = supabase
    .from('products')
    .select(
      '*, developers(name, slug), product_formats(formats(code, name)), product_categories(categories(name, slug))',
    )
    .order('initial_release_year', { ascending: false });
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.year) query = query.eq('initial_release_year', filters.year);
  if (filters.developerId)
    query = query.eq('developer_id', filters.developerId);
  const { data, error } = await query;
  checkError(error);
  return (data ?? []) as ArchiveProduct[];
}

export const getDeveloper = cache(async (slug: string) => {
  const supabase = database();
  const { data, error } = await supabase
    .from('developers')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();
  checkError(error);
  if (!data) return null;
  return { ...data, products: await getProducts({ developerId: data.id }) };
});

export async function getCategories() {
  const supabase = database();
  const { data, error } = await supabase
    .from('categories')
    .select('*, product_categories(product_id)')
    .order('name');
  checkError(error);
  return data ?? [];
}

export async function getDevelopers() {
  const { data, error } = await database()
    .from('developers')
    .select('id, name, slug, country, products(id)')
    .order('name');
  checkError(error);
  return data ?? [];
}

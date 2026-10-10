-- Apply once in this archive's Supabase SQL Editor, before deploying the new
-- intake routes. Re-runnable; preserves existing products and submissions.
begin;

create table if not exists public.correction_submissions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete restrict,
  developer_id uuid references public.developers(id) on delete restrict,
  contact_email text not null check (char_length(contact_email) between 3 and 254),
  proposed_change text not null check (char_length(proposed_change) between 10 and 5000),
  explanation text check (char_length(explanation) <= 2000),
  source_url text not null,
  status public.moderation_status not null default 'pending',
  review_note text,
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  check (num_nonnulls(product_id, developer_id) = 1)
);
alter table public.correction_submissions enable row level security;
drop policy if exists "archive admins review corrections" on public.correction_submissions;
create policy "archive admins review corrections" on public.correction_submissions
  for all to authenticated using (public.is_archive_admin()) with check (public.is_archive_admin());
grant select, update on public.correction_submissions to authenticated;
revoke all on public.correction_submissions from anon;
revoke insert, delete on public.correction_submissions from anon, authenticated;

-- Only the validated intake RPC can create submissions. Closing the old table
-- insert policy prevents bypassing moderation/rate checks with the public key.
drop policy if exists "anyone can submit plugins" on public.developer_submissions;
revoke insert on public.developer_submissions from anon, authenticated;

create table if not exists public.archive_intake_events (
  id bigint generated always as identity primary key,
  email_hash text not null,
  created_at timestamptz not null default now()
);
alter table public.archive_intake_events enable row level security;
revoke all on public.archive_intake_events from anon, authenticated;
create index if not exists archive_intake_events_date on public.archive_intake_events(created_at);
create index if not exists archive_intake_events_email on public.archive_intake_events(email_hash, created_at);

create or replace function public.archive_valid_web_url(value text)
returns boolean language sql immutable set search_path = '' as $$
  select value is not null and char_length(value) between 8 and 1000
    and value ~* '^https?://[^/?#[:space:]@:]+(:[0-9]{1,5})?([/?#][^[:space:]]*)?$';
$$;

create or replace function public.submit_archive_intake(intake_kind text, payload jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  contact text := lower(btrim(payload->>'contact_email'));
  fingerprint text;
  url_key text;
  product uuid;
  developer uuid;
begin
  if intake_kind not in ('plugin', 'correction') or jsonb_typeof(payload) <> 'object'
     or octet_length(payload::text) > 24000 or contact is null
     or char_length(contact) > 254 or contact !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Invalid intake' using errcode = '22023';
  end if;
  foreach url_key in array array['official_url', 'developer_website', 'source_url'] loop
    if nullif(payload->>url_key, '') is not null and not public.archive_valid_web_url(payload->>url_key) then
      raise exception 'Invalid website address' using errcode = '22023';
    end if;
  end loop;
  if intake_kind = 'plugin' then
    if coalesce(char_length(btrim(payload->>'developer_name')), 0) not between 1 and 160
       or coalesce(char_length(btrim(payload->>'product_name')), 0) not between 1 and 160
       or coalesce(char_length(payload->>'product_type'), 0) > 160
       or coalesce(char_length(payload->>'description'), 0) > 5000
       or not public.archive_valid_web_url(payload->>'official_url') then
      raise exception 'Invalid product details' using errcode = '22023';
    end if;
    if payload->>'initial_release_year' is not null and
       (payload->>'initial_release_year' !~ '^[0-9]{4}$' or (payload->>'initial_release_year')::integer not between 1950 and 2100) then
      raise exception 'Invalid year' using errcode = '22023';
    end if;
  else
    product := nullif(payload->>'product_id', '')::uuid;
    developer := nullif(payload->>'developer_id', '')::uuid;
    if num_nonnulls(product, developer) <> 1
       or coalesce(char_length(btrim(payload->>'proposed_change')), 0) not between 10 and 5000
       or coalesce(char_length(payload->>'explanation'), 0) > 2000
       or not public.archive_valid_web_url(payload->>'source_url') then
      raise exception 'Invalid correction' using errcode = '22023';
    end if;
    if (product is not null and not exists (select 1 from public.products where id = product))
       or (developer is not null and not exists (select 1 from public.developers where id = developer)) then
      raise exception 'Record not found' using errcode = '22023';
    end if;
  end if;

  -- Serialize the gate so concurrent requests cannot race past the limits.
  perform pg_advisory_xact_lock(672983213);
  delete from public.archive_intake_events where created_at < now() - interval '24 hours';
  fingerprint := encode(sha256(convert_to(contact, 'UTF8')), 'hex');
  if (select count(*) from public.archive_intake_events where email_hash = fingerprint and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.archive_intake_events where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'Submission limit reached' using errcode = 'P0429';
  end if;
  insert into public.archive_intake_events(email_hash) values (fingerprint);
  if intake_kind = 'plugin' then
    insert into public.developer_submissions(developer_name, developer_website, contact_email, product_name, product_type, initial_release_year, official_url, description, source_url, status)
    values (btrim(payload->>'developer_name'), nullif(payload->>'developer_website',''), contact, btrim(payload->>'product_name'), nullif(payload->>'product_type',''), (payload->>'initial_release_year')::smallint, payload->>'official_url', nullif(payload->>'description',''), nullif(payload->>'source_url',''), 'pending');
  else
    insert into public.correction_submissions(product_id, developer_id, contact_email, proposed_change, explanation, source_url, status)
    values (product, developer, contact, btrim(payload->>'proposed_change'), nullif(payload->>'explanation',''), payload->>'source_url', 'pending');
  end if;
end;
$$;
revoke all on function public.submit_archive_intake(text, jsonb) from public;
grant execute on function public.submit_archive_intake(text, jsonb) to anon, authenticated;

-- New product creation and marking the submission reviewed share one transaction.
-- Existing developers are reused, never updated; existing products are never
-- overwritten. A unique constraint also protects concurrent duplicate approvals.
create or replace function public.review_archive_submission(p_id uuid, p_decision text, p_note text, p_developer_slug text, p_product_slug text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  submission public.developer_submissions%rowtype;
  developer uuid;
  product uuid;
  source uuid;
  source_url text;
begin
  if not public.is_archive_admin() then raise exception 'Editor access required' using errcode = '42501'; end if;
  if p_decision not in ('approved','rejected') or char_length(coalesce(p_note,'')) > 2000
     or (p_decision = 'rejected' and char_length(btrim(coalesce(p_note,''))) < 3) then
    raise exception 'Invalid review' using errcode = '22023';
  end if;
  select * into submission from public.developer_submissions where id = p_id for update;
  if not found or submission.status <> 'pending' then raise exception 'Already reviewed' using errcode = 'P0409'; end if;
  if p_decision = 'approved' then
    if p_developer_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or p_product_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
      raise exception 'Invalid slug' using errcode = '22023';
    end if;
    if not public.archive_valid_web_url(submission.official_url)
       or (submission.developer_website is not null and not public.archive_valid_web_url(submission.developer_website))
       or (submission.source_url is not null and not public.archive_valid_web_url(submission.source_url)) then
      raise exception 'Invalid website address' using errcode = '22023';
    end if;
    -- Serializing developer creation avoids a conflict between distinct plugins
    -- submitted for the same previously undocumented developer.
    perform pg_advisory_xact_lock(672983214);
    select id into developer from public.developers
      where slug = p_developer_slug or lower(name) = lower(submission.developer_name)
      order by (slug = p_developer_slug) desc limit 1;
    if developer is null then
      insert into public.developers(slug,name,website_url)
      values (p_developer_slug,submission.developer_name,submission.developer_website) returning id into developer;
    end if;
    if exists (select 1 from public.products where developer_id = developer
               and (slug = p_product_slug or lower(name) = lower(submission.product_name))) then
      raise exception 'Existing record: review changes in the editor instead' using errcode = 'P0409';
    end if;
    insert into public.products(developer_id,slug,name,product_type,initial_release_year,short_description,official_url,status)
    values (developer,p_product_slug,submission.product_name,submission.product_type,submission.initial_release_year,submission.description,submission.official_url,'active') returning id into product;
    foreach source_url in array array[submission.official_url,submission.source_url] loop
      if source_url is not null then
        insert into public.sources(title,url,source_type,accessed_date)
        values (submission.product_name || ' — submitted reference',source_url,
          case when source_url = submission.official_url then 'official_website'::public.source_type else 'other'::public.source_type end,current_date)
        on conflict (url) do nothing;
        select id into source from public.sources where url = source_url;
        insert into public.product_sources(product_id,source_id) values (product,source) on conflict do nothing;
      end if;
    end loop;
  end if;
  update public.developer_submissions set status = p_decision::public.moderation_status,
    review_note = nullif(btrim(p_note),''), reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
end;
$$;
revoke all on function public.review_archive_submission(uuid,text,text,text,text) from public, anon;
grant execute on function public.review_archive_submission(uuid,text,text,text,text) to authenticated;

create or replace function public.review_archive_correction(p_id uuid, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare current_status public.moderation_status;
begin
  if not public.is_archive_admin() then raise exception 'Editor access required' using errcode = '42501'; end if;
  if p_decision not in ('approved','rejected') or char_length(btrim(coalesce(p_note,''))) not between 3 and 2000 then
    raise exception 'An editorial outcome note is required' using errcode = '22023';
  end if;
  select status into current_status from public.correction_submissions where id = p_id for update;
  if not found or current_status <> 'pending' then raise exception 'Already reviewed' using errcode = 'P0409'; end if;
  update public.correction_submissions set status = p_decision::public.moderation_status,
    review_note = btrim(p_note), reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
end;
$$;
revoke all on function public.review_archive_correction(uuid,text,text) from public, anon;
grant execute on function public.review_archive_correction(uuid,text,text) to authenticated;

-- Existing signed-in paths may only create pending, unreviewed suggestions.
drop policy if exists "signed in users suggest edits" on public.edit_suggestions;
create policy "signed in users suggest edits" on public.edit_suggestions for insert to authenticated
  with check (auth.uid() = user_id and status = 'pending' and reviewed_by is null and reviewed_at is null);
drop policy if exists "signed in users create comments" on public.comments;
create policy "signed in users create comments" on public.comments for insert to authenticated
  with check (auth.uid() = user_id and moderation_status = 'pending');
commit;

import { requireAdmin, slugify } from '@/lib/admin';
import { InputError, readJson, text, uuid } from '@/lib/input';

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.supabase)
    return Response.json({ error: auth.error }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const view = params.get('view') === 'reviewed' ? 'reviewed' : 'pending';
  const rawPage = params.get('page') ?? '1';
  const page = Number(rawPage);
  if (
    !/^\d+$/.test(rawPage) ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 1000000
  )
    return Response.json({ error: 'Invalid page number.' }, { status: 400 });
  const pageSize = 50;
  const offset = (page - 1) * pageSize;
  let query = auth.supabase
    .from('developer_submissions')
    .select('*', { count: 'exact' });
  query =
    view === 'pending'
      ? query.eq('status', 'pending').order('created_at', { ascending: true })
      : query
          .in('status', ['approved', 'rejected'])
          .order('reviewed_at', { ascending: false });
  query = query
    .order('id', { ascending: true })
    .range(offset, offset + pageSize - 1);
  const { data, error, count } = await query;
  if (error)
    return Response.json(
      { error: 'Unable to load submissions.' },
      { status: 500 },
    );
  const submissions = await Promise.all(
    (data ?? []).map(async (submission) => {
      let { data: developer, error: developerError } = await auth
        .supabase!.from('developers')
        .select('id, name, slug, website_url')
        .eq('slug', slugify(submission.developer_name))
        .maybeSingle();
      if (developerError) throw new Error('Duplicate check failed');
      if (!developer) {
        const result = await auth
          .supabase!.from('developers')
          .select('id, name, slug, website_url')
          .ilike('name', submission.developer_name.replace(/[\\%_]/g, '\\$&'))
          .maybeSingle();
        if (result.error) throw new Error('Duplicate check failed');
        developer = result.data;
      }
      let existing = null;
      if (developer) {
        const result = await auth
          .supabase!.from('products')
          .select(
            'id, name, slug, product_type, short_description, initial_release_year, official_url, status',
          )
          .eq('developer_id', developer.id)
          .eq('slug', slugify(submission.product_name))
          .maybeSingle();
        if (result.error) throw new Error('Duplicate check failed');
        existing = result.data;
        if (!existing) {
          const named = await auth
            .supabase!.from('products')
            .select(
              'id, name, slug, product_type, short_description, initial_release_year, official_url, status',
            )
            .eq('developer_id', developer.id)
            .ilike('name', submission.product_name.replace(/[\\%_]/g, '\\$&'))
            .maybeSingle();
          if (named.error) throw new Error('Duplicate check failed');
          existing = named.data;
        }
      }
      return {
        ...submission,
        existing_product: existing
          ? { ...existing, developer_slug: developer!.slug }
          : null,
        existing_developer: developer,
      };
    }),
  ).catch(() => null);
  if (!submissions)
    return Response.json(
      {
        error:
          'Unable to check submissions against existing records. Please retry.',
      },
      { status: 503 },
    );
  return Response.json({
    submissions,
    view,
    page,
    total: count ?? 0,
    pageSize,
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.supabase)
    return Response.json({ error: auth.error }, { status: 401 });
  let body;
  try {
    body = await readJson(request);
    uuid(body.submissionId);
    text(body.reviewNote, 2000);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof InputError
            ? error.message
            : 'Invalid review action.',
      },
      { status: 400 },
    );
  }
  const submissionId = body.submissionId as string;
  const decision = body.decision;
  const reviewNote = text(body.reviewNote, 2000);
  if (!['approved', 'rejected'].includes(decision as string))
    return Response.json({ error: 'Invalid review action.' }, { status: 400 });
  if (decision === 'rejected' && reviewNote.length < 3)
    return Response.json(
      { error: 'Add a short reason before rejecting this submission.' },
      { status: 400 },
    );

  const { data: submission, error: findError } = await auth.supabase
    .from('developer_submissions')
    .select('*')
    .eq('id', submissionId)
    .eq('status', 'pending')
    .maybeSingle();
  if (findError)
    return Response.json(
      { error: 'Unable to load this submission. Please retry.' },
      { status: 503 },
    );
  if (!submission)
    return Response.json(
      { error: 'This submission is no longer awaiting review.' },
      { status: 409 },
    );

  const { error: reviewError } = await auth.supabase.rpc(
    'review_archive_submission',
    {
      p_id: submissionId,
      p_decision: decision,
      p_note: reviewNote,
      p_developer_slug: slugify(submission.developer_name),
      p_product_slug: slugify(submission.product_name),
    },
  );
  if (reviewError) {
    if (['P0409', '23505'].includes(reviewError.code))
      return Response.json(
        {
          error:
            'This record already exists or the submission was already reviewed. Existing archive data has not been changed. Open the existing record in the editor to review individual corrections.',
        },
        { status: 409 },
      );
    if (reviewError.code === '22023')
      return Response.json(
        {
          error:
            'Check the submission’s names, website addresses, and editorial note before approving.',
        },
        { status: 400 },
      );
    return Response.json(
      {
        error:
          'Review could not be saved. No changes were published. Please retry.',
      },
      { status: 503 },
    );
  }
  return Response.json({
    message:
      decision === 'approved'
        ? 'Submission approved and published to the archive.'
        : 'Submission declined and the editorial note was saved.',
  });
}

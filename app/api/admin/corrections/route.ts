import { requireAdmin } from '@/lib/admin';
import { InputError, readJson, text, uuid } from '@/lib/input';

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.supabase)
    return Response.json({ error: auth.error }, { status: 401 });
  const view =
    new URL(request.url).searchParams.get('view') === 'reviewed'
      ? 'reviewed'
      : 'pending';
  let query = auth.supabase
    .from('correction_submissions')
    .select(
      '*, products(id, name, slug, developers(slug)), developers(id, name, slug)',
    )
    .limit(50);
  query =
    view === 'pending'
      ? query.eq('status', 'pending').order('created_at')
      : query
          .in('status', ['approved', 'rejected'])
          .order('reviewed_at', { ascending: false });
  const { data, error } = await query;
  if (error)
    return Response.json(
      { error: 'Unable to load corrections. Please retry.' },
      { status: 503 },
    );
  return Response.json({ corrections: data ?? [], view });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.supabase)
    return Response.json({ error: auth.error }, { status: 401 });
  try {
    const body = await readJson(request);
    const id = uuid(body.id);
    const note = text(body.reviewNote, 2000);
    if (
      !['approved', 'rejected'].includes(body.decision as string) ||
      note.length < 3
    )
      throw new InputError('Add an editorial note explaining the outcome.');
    const { error } = await auth.supabase.rpc('review_archive_correction', {
      p_id: id,
      p_decision: body.decision,
      p_note: note,
    });
    if (error)
      return Response.json(
        {
          error:
            error.code === 'P0409'
              ? 'This correction has already been reviewed.'
              : 'Unable to save this review. Please retry.',
        },
        { status: error.code === 'P0409' ? 409 : 503 },
      );
    return Response.json({
      message:
        body.decision === 'approved'
          ? 'Correction marked resolved. Archive changes are saved separately in the editor.'
          : 'Correction declined with an editorial note.',
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof InputError ? error.message : 'Invalid review.',
      },
      { status: 400 },
    );
  }
}

import { anonymousClient } from './admin';
import { InputError } from './input';

// Best-effort burst protection per Worker isolate. Durable limits are enforced
// inside submit_archive_intake in Postgres; do not rely on this map alone.
const bursts = new Map<string, { count: number; expires: number }>();
export function intakeGuard(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin)
    throw new InputError('Submit this form from the archive website.');
  const ip = request.headers.get('cf-connecting-ip');
  if (!ip) return;
  const now = Date.now();
  for (const [key, entry] of bursts)
    if (entry.expires <= now) bursts.delete(key);
  if (bursts.size >= 5000 && !bursts.has(ip)) return;
  const entry = bursts.get(ip) ?? { count: 0, expires: now + 60_000 };
  entry.count++;
  bursts.set(ip, entry);
  if (entry.count > 5) throw new IntakeLimitError();
}
export class IntakeLimitError extends Error {}

export async function saveIntake(
  kind: 'plugin' | 'correction',
  payload: Record<string, unknown>,
) {
  const supabase = anonymousClient();
  if (!supabase)
    return Response.json(
      {
        error:
          'Submissions are temporarily unavailable. Please try again later.',
      },
      { status: 503 },
    );
  const { error } = await supabase.rpc('submit_archive_intake', {
    intake_kind: kind,
    payload,
  });
  if (error) {
    if (error.code === 'P0429')
      return Response.json(
        { error: 'Submission limit reached. Please try again in an hour.' },
        { status: 429, headers: { 'Retry-After': '3600' } },
      );
    if (error.code === '22023' || error.code === '23514')
      return Response.json(
        {
          error:
            'Please check the details and website addresses in your submission.',
        },
        { status: 400 },
      );
    console.error('Archive intake failed', { code: error.code });
    return Response.json(
      {
        error:
          'Submissions are temporarily unavailable. Your message has not been saved; please try again later.',
      },
      { status: 503 },
    );
  }
  return Response.json(
    {
      message:
        'Thanks — your submission has been saved for editorial review. Nothing is published automatically.',
    },
    { status: 201 },
  );
}

export function intakeError(error: unknown) {
  if (error instanceof IntakeLimitError)
    return Response.json(
      { error: 'Too many attempts. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': '60' } },
    );
  if (error instanceof InputError)
    return Response.json({ error: error.message }, { status: 400 });
  console.error('Archive intake unavailable');
  return Response.json(
    {
      error: 'Submissions are temporarily unavailable. Please try again later.',
    },
    { status: 503 },
  );
}

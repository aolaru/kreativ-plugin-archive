export class InputError extends Error {}

export function text(value: unknown, max = 2000) {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > max)
    throw new InputError(`Text must be at most ${max} characters.`);
  return value.trim();
}

export function webUrl(value: unknown, required = false) {
  const input = text(value, 1000);
  if (!input && !required) return null;
  try {
    const url = new URL(input);
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      !url.hostname ||
      url.username ||
      url.password
    )
      throw new Error();
    return url.href;
  } catch {
    throw new InputError('Use a complete http:// or https:// website address.');
  }
}

export function email(value: unknown) {
  const input = text(value, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input))
    throw new InputError('Please provide a valid contact email.');
  return input;
}

export function releaseYear(value: unknown) {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1950 || parsed > 2100)
    throw new InputError('Release year must be between 1950 and 2100.');
  return parsed;
}

export function uuid(value: unknown) {
  const input = text(value, 36);
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      input,
    )
  )
    throw new InputError('Invalid archive record.');
  return input;
}

// JSON.stringify alone does not stop HTML's script parser from seeing </script>.
export function safeJsonLd(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export async function readJson(request: Request) {
  if (
    !request.headers
      .get('content-type')
      ?.toLowerCase()
      .startsWith('application/json')
  )
    throw new InputError('Send JSON with Content-Type: application/json.');
  const limit = 24_000;
  if (Number(request.headers.get('content-length')) > limit)
    throw new InputError('The submission is too large.');
  const reader = request.body?.getReader();
  if (!reader) throw new InputError('No submission was supplied.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new InputError('The submission is too large.');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    const body = JSON.parse(new TextDecoder().decode(bytes));
    if (!body || Array.isArray(body) || typeof body !== 'object')
      throw new Error();
    return body as Record<string, unknown>;
  } catch {
    throw new InputError('Invalid JSON submission.');
  }
}

export async function readEditorInput(request: Request) {
  const body = await readJson(request);
  for (const [key, value] of Object.entries(body)) {
    if (typeof value === 'string')
      text(
        value,
        [
          'overview',
          'description',
          'shortDescription',
          'versionNotes',
        ].includes(key)
          ? 10000
          : 2000,
      );
  }
  for (const key of [
    'websiteUrl',
    'officialUrl',
    'sourceUrl',
    'screenshotUrl',
    'screenshotSourceUrl',
    'audioUrl',
  ]) {
    if (key in body) body[key] = webUrl(body[key]);
  }
  for (const key of ['initialReleaseYear', 'discontinuedYear', 'foundedYear'])
    if (key in body) releaseYear(body[key]);
  return body;
}

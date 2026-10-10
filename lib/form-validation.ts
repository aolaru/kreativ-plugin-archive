import { webUrl } from './input';
export type FieldErrors = Record<string, string>;
export function validateContributorForm(
  values: Record<string, string>,
  kind: 'plugin' | 'correction',
): FieldErrors {
  const errors: FieldErrors = {};
  const text = (key: string, label: string, min: number, max: number) => {
    const length = (values[key] ?? '').trim().length;
    if (length < min)
      errors[key] =
        min === 1
          ? `Enter ${label}.`
          : `Use at least ${min} characters for ${label}.`;
    else if ((values[key] ?? '').length > max)
      errors[key] = `Keep ${label} within ${max} characters.`;
  };
  const url = (key: string, required = false) => {
    try {
      webUrl(values[key], required);
    } catch {
      errors[key] =
        'Enter a complete http:// or https:// address without a username or password.';
    }
  };
  text('contactEmail', 'a contact email', 1, 254);
  if (
    !errors.contactEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.contactEmail?.trim() ?? '')
  )
    errors.contactEmail =
      'Enter a valid email address, such as you@company.com.';
  if (kind === 'plugin') {
    text('developerName', 'the developer or company name', 1, 160);
    text('productName', 'the plugin name', 1, 160);
    text('productType', 'the plugin type', 0, 160);
    text('description', 'the description', 0, 5000);
    url('officialUrl', true);
    url('developerWebsite');
    url('sourceUrl');
    const year = values.initialReleaseYear?.trim();
    if (
      year &&
      (!/^\d{4}$/.test(year) || Number(year) < 1950 || Number(year) > 2100)
    )
      errors.initialReleaseYear =
        'Enter a four-digit year between 1950 and 2100, or leave it blank.';
  } else {
    text('proposedChange', 'the proposed correction', 10, 5000);
    text('explanation', 'the additional context', 0, 2000);
    url('sourceUrl', true);
  }
  return errors;
}

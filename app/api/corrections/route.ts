import { email, InputError, readJson, text, uuid, webUrl } from '@/lib/input';
import { intakeError, intakeGuard, saveIntake } from '@/lib/intake';

export async function POST(request: Request) {
  try {
    intakeGuard(request);
    const body = await readJson(request);
    if (text(body.company))
      throw new InputError('Unable to accept this submission.');
    if (Boolean(body.productId) === Boolean(body.developerId))
      throw new InputError('Choose one archive record.');
    const proposedChange = text(body.proposedChange, 5000);
    if (proposedChange.length < 10)
      throw new InputError(
        'Describe the correction in at least 10 characters.',
      );
    return await saveIntake('correction', {
      product_id: body.productId ? uuid(body.productId) : null,
      developer_id: body.developerId ? uuid(body.developerId) : null,
      contact_email: email(body.contactEmail),
      proposed_change: proposedChange,
      explanation: text(body.explanation, 2000) || null,
      source_url: webUrl(body.sourceUrl, true),
    });
  } catch (error) {
    return intakeError(error);
  }
}

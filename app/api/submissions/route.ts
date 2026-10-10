import {
  email,
  InputError,
  readJson,
  releaseYear,
  text,
  webUrl,
} from '@/lib/input';
import { intakeError, intakeGuard, saveIntake } from '@/lib/intake';

export async function POST(request: Request) {
  try {
    intakeGuard(request);
    const body = await readJson(request);
    if (text(body.company))
      throw new InputError('Unable to accept this submission.');
    const developerName = text(body.developerName, 160);
    const productName = text(body.productName, 160);
    if (!developerName || !productName)
      throw new InputError('Please provide the developer and product names.');
    return await saveIntake('plugin', {
      developer_name: developerName,
      developer_website: webUrl(body.developerWebsite),
      contact_email: email(body.contactEmail),
      product_name: productName,
      product_type: text(body.productType, 160) || null,
      initial_release_year: releaseYear(body.initialReleaseYear),
      official_url: webUrl(body.officialUrl, true),
      description: text(body.description, 5000) || null,
      source_url: webUrl(body.sourceUrl),
    });
  } catch (error) {
    return intakeError(error);
  }
}

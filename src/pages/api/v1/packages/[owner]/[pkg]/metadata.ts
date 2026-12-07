import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { findPackageByName, updatePackageMetadata } from '../../../../../../lib/db';
import { isCategory } from '../../../../../../lib/categories';
import { MAX_SUMMARY_LENGTH } from '../../../../../../lib/manifest';
import { apiError } from '../../../../../../i18n/apiMessages';
import { errorResponse, json } from '../../../../../../lib/http';
import { resolveMutationSession } from '../../../../../../lib/session';

export const prerender = false;

export const POST: APIRoute = async ({ params, request }) => {
  const { DB: db, SESSION_SECRET: sessionSecret } = env;

  const session = await resolveMutationSession(request, sessionSecret);
  if (!session) {
    return apiError(request, 401, 'unauthorized', 'unauthorized');
  }

  const name = `${params.owner}/${params.pkg}`;
  const pkg = await findPackageByName(db, name);
  if (!pkg) {
    return apiError(request, 404, 'not_found', 'notFound', { name });
  }
  if (pkg.owner_id !== session.ownerId) {
    return apiError(request, 403, 'forbidden', 'notOwnerMetadata');
  }

  let body: { summary?: unknown; category?: unknown };
  try {
    body = await request.json();
  } catch {
    return apiError(request, 400, 'invalid_body', 'bodyMustBeJson');
  }

  if (!isCategory(body.category)) {
    return apiError(request, 400, 'invalid_category', 'invalidCategory');
  }
  if (body.summary !== null && typeof body.summary !== 'string') {
    return apiError(request, 400, 'invalid_summary', 'summaryNotString');
  }
  if (typeof body.summary === 'string' && body.summary.length > MAX_SUMMARY_LENGTH) {
    return apiError(request, 400, 'invalid_summary', 'summaryTooLong', { max: MAX_SUMMARY_LENGTH });
  }

  await updatePackageMetadata(db, pkg.id, { summary: body.summary ?? null, category: body.category });

  return json({ name, summary: body.summary ?? null, category: body.category });
};

import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { findPackageByName, findVersion } from '../../../../../../lib/db';
import { apiError } from '../../../../../../i18n/apiMessages';
import { errorResponse, json } from '../../../../../../lib/http';
import { createReport } from '../../../../../../lib/moderation';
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

  let body: { reason?: unknown; version?: unknown };
  try {
    body = await request.json();
  } catch {
    return apiError(request, 400, 'invalid_body', 'bodyMustBeJson');
  }
  if (typeof body.reason !== 'string' || !body.reason.trim()) {
    return apiError(request, 400, 'invalid_body', 'reasonRequired');
  }

  let packageVersionId: number | null = null;
  if (typeof body.version === 'string') {
    const version = await findVersion(db, pkg.id, body.version);
    if (!version) {
      return apiError(request, 400, 'invalid_body', 'versionNotFound', { version: body.version, name });
    }
    packageVersionId = version.id;
  }

  const report = await createReport(db, {
    packageId: pkg.id,
    packageVersionId,
    reporterOwnerId: session.ownerId,
    reason: body.reason,
  });

  return json({ id: report.id, status: report.status, createdAt: report.created_at }, { status: 201 });
};

import { cookies } from 'next/headers';
import { readCurrentSession } from '@/lib/appointments';
import { listApplications } from '@/lib/afrique-applications.mjs';
import { createCvStore } from '@/lib/afrique-cv.mjs';
import { serveApplicationCv } from '@/lib/afrique-cv-admin.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, context: { params: Promise<{ submissionId: string }> }) {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return Response.json({ error: 'Non autorisé' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
  const session = await readCurrentSession((await cookies()).get('finab_session')?.value);
  const { submissionId } = await context.params;
  return serveApplicationCv({ session, submissionId, listApplications, store: createCvStore() });
}

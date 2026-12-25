import { CV_ID } from './afrique-cv.mjs';

/** @param {{session: {role?: string}|null, submissionId: string, listApplications: ()=>Promise<unknown[]>, store: {download:(id:string)=>Promise<Buffer>}}} input */
export async function serveApplicationCv({ session, submissionId, listApplications, store }) {
  if (!session || !['owner', 'admin'].includes(session.role || '')) {
    return Response.json({ error: 'Non autorisé' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }
  if (!CV_ID.test(submissionId)) return Response.json({ error: 'CV introuvable' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const rows = await listApplications();
  const application = rows.find((row) => row && row.submissionId === submissionId);
  if (!application || application.cvReceived !== true) return Response.json({ error: 'CV introuvable' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  try {
    const bytes = await store.download(submissionId);
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="CV-${submissionId.slice(0, 8)}.pdf"`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': 'sandbox',
      },
    });
  } catch {
    return Response.json({ error: 'CV introuvable' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
}

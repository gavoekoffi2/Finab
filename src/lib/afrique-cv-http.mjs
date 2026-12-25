import { createCvStore, readCvBody, CV_ID, CV_TOKEN, MAX_CV_BYTES } from './afrique-cv.mjs';
import { recruitmentConfiguration } from './afrique-recruitment.ts';

function response(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
}

/** @param {{env?: Record<string,string|undefined>, now?:()=>number, store?: ReturnType<typeof createCvStore>}} options */
export function createCvUploadHandlers({ env = process.env, now = Date.now, store = createCvStore({ env, now }) } = {}) {
  const buckets = new Map();
  if (env.NODE_ENV === 'production') {
    const cleanupTimer = setInterval(() => { void store.cleanup().catch(() => undefined); }, 60_000);
    cleanupTimer.unref?.();
  }
  function consume(key, limit) {
    const time = now();
    for (const [k, bucket] of buckets) if (bucket.until <= time) buckets.delete(k);
    const bucket = buckets.get(key) || { count: 0, until: time + 600_000 };
    if (bucket.count >= limit || buckets.size >= 10_000) return false;
    bucket.count += 1; buckets.set(key, bucket); return true;
  }
  function requestId(request) {
    const id = new URL(request.url).searchParams.get('submissionId') || '';
    return CV_ID.test(id) ? id : '';
  }
  function authorizeRequest(request) {
    const origin = env.FINAB_PUBLIC_ORIGIN || 'https://finablasolution.cloud';
    if (request.headers.get('origin') !== origin) return response({ ok: false, code: 'ORIGINE_REFUSEE' }, 403);
    if (!recruitmentConfiguration(env).open) return response({ ok: false, code: 'COLLECTE_FERMEE' }, 503);
    const ip = (request.headers.get(env.FINAB_AFRIQUE_TRUSTED_IP_HEADER || 'x-real-ip') || 'unknown').slice(0,128);
    if (!consume('global', 300) || !consume(`client:${ip}`, 20)) return response({ ok: false, code: 'TROP_DE_TENTATIVES' }, 429, { 'Retry-After': '600' });
    return null;
  }
  return {
    async POST(request) {
      const denied = authorizeRequest(request); if (denied) return denied;
      const id = requestId(request); const token = request.headers.get('x-cv-upload-token') || '';
      if (!id || request.headers.get('idempotency-key') !== id || !CV_TOKEN.test(token)) return response({ ok: false, code: 'CV_INVALIDE' }, 400);
      if ((request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() !== 'application/pdf') return response({ ok: false, code: 'FORMAT_CV_INVALIDE' }, 415);
      if (Number(request.headers.get('content-length') || 0) > MAX_CV_BYTES) return response({ ok: false, code: 'CV_TROP_VOLUMINEUX' }, 413);
      let bytes;
      try { bytes = await readCvBody(request); }
      catch (error) { return response({ ok: false, code: error?.message === 'CV_TROP_VOLUMINEUX' ? 'CV_TROP_VOLUMINEUX' : 'CV_INVALIDE' }, error?.message === 'CV_TROP_VOLUMINEUX' ? 413 : 400); }
      try { await store.upload(id, bytes, token); return response({ ok: true }); }
      catch (error) {
        const code = error?.message || 'CV_INVALIDE';
        const status = code === 'CV_CAPACITE' ? 503 : code === 'CV_CONFLIT' || code === 'CV_DEJA_JOINT' ? 409 : 400;
        return response({ ok: false, code: status === 400 ? 'CV_INVALIDE' : code }, status);
      }
    },
    async DELETE(request) {
      const denied = authorizeRequest(request); if (denied) return denied;
      const id = requestId(request); const token = request.headers.get('x-cv-upload-token') || '';
      if (!id || !CV_TOKEN.test(token)) return response({ ok: false, code: 'CV_INVALIDE' }, 400);
      try { await store.remove(id, token); return response({ ok: true }); }
      catch { return response({ ok: false, code: 'CV_INVALIDE' }, 400); }
    },
  };
}

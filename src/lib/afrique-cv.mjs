import { mkdir, chmod, readFile, writeFile, readdir, rm, rename, stat } from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

export const MAX_CV_BYTES = 5 * 1024 * 1024;
export const CV_TTL_MS = 24 * 60 * 60 * 1000;
export const CV_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const CV_TOKEN = /^[0-9a-f]{64}$/;
let queue = Promise.resolve();
function exclusive(operation) {
  const result = queue.then(operation);
  queue = result.catch(() => undefined);
  return result;
}
function digest(value) { return createHash('sha256').update(value).digest('hex'); }
function validPdf(bytes) {
  return bytes.length >= 12 && bytes.length <= MAX_CV_BYTES && /^%PDF-[12]\.[0-9][\r\n]/.test(bytes.subarray(0, 10).toString('ascii')) && /%%EOF\s*$/.test(bytes.subarray(-1024).toString('ascii'));
}
async function privateDir(dir) { await mkdir(dir, { recursive: true, mode: 0o700 }); await chmod(dir, 0o700); }

/** @param {{env?: Record<string, string | undefined>, now?: () => number}} options */
export function createCvStore({ env = process.env, now = Date.now } = {}) {
  const root = path.resolve(env.FINAB_DATA_DIR || path.join(process.cwd(), 'data'), 'afrique-cv');
  const pending = path.join(root, 'pending');
  const attached = path.join(root, 'attached');
  function location(base, id) {
    if (!CV_ID.test(id)) throw new Error('CV_INVALIDE');
    return path.join(base, id);
  }
  async function init() { await privateDir(root); await privateDir(pending); await privateDir(attached); }
  async function metadata(dir) {
    const m = JSON.parse(await readFile(path.join(dir, 'meta.json'), 'utf8'));
    if (!CV_ID.test(m.fileId) || !CV_TOKEN.test(m.tokenHash) || !Number.isFinite(m.createdAt)) throw new Error('CV_INVALIDE');
    return m;
  }
  async function cleanupUnlocked() {
    await init();
    for (const id of await readdir(pending)) {
      if (!CV_ID.test(id)) continue;
      const dir = location(pending, id);
      let createdAt;
      try { createdAt = (await metadata(dir)).createdAt; }
      catch { createdAt = (await stat(dir)).mtimeMs; }
      if (now() - createdAt >= CV_TTL_MS) await rm(dir, { recursive: true, force: true });
    }
  }
  function checkToken(m, token) {
    if (!CV_TOKEN.test(token) || !timingSafeEqual(Buffer.from(m.tokenHash, 'hex'), Buffer.from(digest(token), 'hex'))) throw new Error('CV_INVALIDE');
  }
  return {
    cleanup() { return exclusive(cleanupUnlocked); },
    /** Raw PDF only; no user filename is ever accepted or persisted. */
    upload(id, bytes, token = randomBytes(32).toString('hex')) {
      return exclusive(async () => {
        const dir = location(pending, id);
        if (!CV_TOKEN.test(token) || !validPdf(bytes)) throw new Error('CV_INVALIDE');
        await cleanupUnlocked();
        try { await stat(location(attached, id)); throw new Error('CV_DEJA_JOINT'); }
        catch (error) { if (error.code !== 'ENOENT') throw error; }
        try {
          const m = await metadata(dir);
          checkToken(m, token);
          if (m.contentHash !== digest(bytes)) throw new Error('CV_CONFLIT');
          return token;
        } catch (error) { if (error.code !== 'ENOENT') throw error; }
        if ((await readdir(pending)).length >= 500) throw new Error('CV_CAPACITE');
        await privateDir(dir);
        const fileId = randomUUID();
        try {
          await writeFile(path.join(dir, `${fileId}.pdf`), bytes, { mode: 0o600, flag: 'wx' });
          await writeFile(path.join(dir, 'meta.json'), JSON.stringify({ fileId, tokenHash: digest(token), contentHash: digest(bytes), createdAt: now() }), { mode: 0o600, flag: 'wx' });
        } catch (error) { await rm(dir, { recursive: true, force: true }); throw error; }
        return token;
      });
    },
    remove(id, token) {
      return exclusive(async () => {
        const dir = location(pending, id);
        try { checkToken(await metadata(dir), token); }
        catch (error) { if (error.code === 'ENOENT') return; throw error; }
        await rm(dir, { recursive: true, force: true });
      });
    },
    // Call only AFTER server payment verification. The callback persists the application.
    // Rename before persistence makes crashes retryable; download also requires the saved application.
    finalize(id, token, persist) {
      return exclusive(async () => {
        await cleanupUnlocked();
        const target = location(attached, id);
        try {
          checkToken(await metadata(target), token);
          return await persist();
        } catch (error) { if (error.code !== 'ENOENT') throw error; }
        const source = location(pending, id);
        checkToken(await metadata(source), token);
        await rename(source, target);
        try { return await persist(); }
        catch (error) { await rename(target, source); throw error; }
      });
    },
    removeAttached(id) {
      return exclusive(async () => rm(location(attached, id), { recursive: true, force: true }));
    },
    async available(id) {
      try {
        const dir = location(attached, id);
        const m = await metadata(dir);
        return (await stat(path.join(dir, `${m.fileId}.pdf`))).isFile();
      } catch { return false; }
    },
    async download(id) {
      const dir = location(attached, id);
      const m = await metadata(dir);
      const bytes = await readFile(path.join(dir, `${m.fileId}.pdf`));
      if (!validPdf(bytes)) throw new Error('CV_INVALIDE');
      return bytes;
    },
  };
}

/** Bounded raw body, including chunked requests without a Content-Length. */
export async function readCvBody(request) {
  if (Number(request.headers.get('content-length') || 0) > MAX_CV_BYTES) throw new Error('CV_TROP_VOLUMINEUX');
  if (!request.body) throw new Error('CV_INVALIDE');
  const reader = request.body.getReader();
  const chunks = []; let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_CV_BYTES) { await reader.cancel(); throw new Error('CV_TROP_VOLUMINEUX'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}

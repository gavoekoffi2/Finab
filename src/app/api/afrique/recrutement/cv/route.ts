import { createCvUploadHandlers } from '@/lib/afrique-cv-http.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const handlers = createCvUploadHandlers();
export const POST = handlers.POST;
export const DELETE = handlers.DELETE;

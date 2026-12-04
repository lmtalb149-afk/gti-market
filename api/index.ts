import type { IncomingMessage, ServerResponse } from 'http';
import type { Request, Response } from 'express';
import { createApp } from '../server';

let appPromise: ReturnType<typeof createApp> | null = null;

function restoreOriginalApiUrl(rawUrl?: string): string {
  const url = rawUrl || '/api';
  if (!url.startsWith('/api/index')) {
    return url;
  }
  const parsed = new URL(url, 'http://localhost');
  const vercelPath = parsed.searchParams.get('__vercel_path');
  if (vercelPath !== null) {
    parsed.searchParams.delete('__vercel_path');
    const cleanPath = vercelPath.replace(/^\/+/, '');
    const qs = parsed.searchParams.toString();
    return `/api/${cleanPath}${qs ? `?${qs}` : ''}`;
  }
  const qs = parsed.searchParams.toString();
  return `/api${qs ? `?${qs}` : ''}`;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  req.url = restoreOriginalApiUrl(req.url);
  if (!appPromise) {
    appPromise = createApp();
  }
  const app = await appPromise;
  return app(req as unknown as Request, res as unknown as Response);
}

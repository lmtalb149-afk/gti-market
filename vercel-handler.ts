import type { IncomingMessage, ServerResponse } from 'http';
import type { NextFunction, Request, Response } from 'express';
import { createApp } from './server';

let appPromise: ReturnType<typeof createApp> | null = null;

export function restoreOriginalApiUrl(rawUrl?: string): string {
  const url = rawUrl || '/api';
  try {
    const parsed = new URL(url, 'http://localhost');
    const vercelPath = parsed.searchParams.get('__vercel_path');
    if (vercelPath !== null) {
      parsed.searchParams.delete('__vercel_path');
      const cleanPath = vercelPath.replace(/^\/+/, '');
      const qs = parsed.searchParams.toString();
      return `/api${cleanPath ? `/${cleanPath}` : ''}${qs ? `?${qs}` : ''}`;
    }
    if (
      parsed.pathname === '/api/index' ||
      parsed.pathname === '/api/index.ts' ||
      parsed.pathname === '/api/index.mjs'
    ) {
      const qs = parsed.searchParams.toString();
      return `/api${qs ? `?${qs}` : ''}`;
    }
    return url;
  } catch {
    return url;
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  req.url = restoreOriginalApiUrl(req.url);

  let app: Awaited<ReturnType<typeof createApp>>;
  try {
    if (!appPromise) {
      appPromise = createApp().catch((err) => {
        appPromise = null;
        throw err;
      });
    }
    app = await appPromise;
  } catch (err) {
    console.error('Vercel API initialization error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'تعذر تشغيل خادم المنصة، يرجى المحاولة مجدداً.' }));
    }
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      res.removeListener('finish', done);
      res.removeListener('close', done);
      resolve();
    };

    res.once('finish', done);
    res.once('close', done);

    try {
      (app as unknown as (req: Request, res: Response, next: NextFunction) => void)(
        req as unknown as Request,
        res as unknown as Response,
        (err?: unknown) => {
          if (!res.headersSent) {
            if (err) {
              console.error('Vercel API request error:', err);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'حدث خطأ غير متوقع في الخادم.' }));
            } else {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'مسار API غير موجود.' }));
            }
          }
          done();
        }
      );
    } catch (err) {
      console.error('Vercel API dispatch error:', err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'حدث خطأ غير متوقع في الخادم.' }));
      }
      done();
    }
  });
}

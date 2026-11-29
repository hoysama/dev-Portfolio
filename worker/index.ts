import { PROJECTS } from '../src/data';

interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

interface ScreenshotActionOptions {
  url: string;
  viewport?: {
    width: number;
    height: number;
    deviceScaleFactor?: number;
  };
  screenshotOptions?: {
    type?: 'png' | 'jpeg' | 'webp';
    quality?: number;
    fullPage?: boolean;
    omitBackground?: boolean;
  };
  gotoOptions?: {
    waitUntil?: 'load' | 'domcontentloaded' | 'networkidle0' | 'networkidle2';
    timeout?: number;
  };
  waitForTimeout?: number;
  addStyleTag?: Array<{ content?: string; url?: string }>;
  userAgent?: string;
}

interface BrowserRun {
  quickAction(action: 'screenshot', options: ScreenshotActionOptions): Promise<Response>;
}

interface WorkersCache {
  match(request: Request | string): Promise<Response | undefined>;
  put(request: Request | string, response: Response): Promise<void>;
  delete(request: Request | string): Promise<boolean>;
}

interface WorkersCacheStorage {
  default: WorkersCache;
}

declare const caches: WorkersCacheStorage;

export interface Env {
  ASSETS: Fetcher;
  BROWSER?: BrowserRun;
}

interface SnapshotTarget {
  id: string;
  url: string;
  image: string;
}

const SNAPSHOT_TTL_SECONDS = 6 * 60 * 60;
const SNAPSHOT_MIN_REFRESH_MS = 60 * 1000;
const SNAPSHOT_VIEWPORT = { width: 1600, height: 1000, deviceScaleFactor: 1 };
const SNAPSHOT_CACHE_VERSION = 'v1';
const SNAPSHOT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';

const SNAPSHOT_TARGETS = new Map<string, SnapshotTarget>();
for (const project of PROJECTS) {
  const liveUrl = project.liveUrl;
  if (liveUrl) {
    SNAPSHOT_TARGETS.set(project.id, {
      id: project.id,
      url: liveUrl,
      image: project.image,
    });
  }
}

function snapshotCacheKey(origin: string, id: string): string {
  return new URL(
    `/__snapshot-cache/${SNAPSHOT_CACHE_VERSION}/${id}`,
    origin
  ).href;
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function cachedResponse(cached: Response, extraHeaders: Record<string, string>): Response {
  const headers = new Headers(cached.headers);
  headers.set('Cache-Control', 'no-store');
  for (const [name, value] of Object.entries(extraHeaders)) {
    headers.set(name, value);
  }

  return new Response(cached.body, {
    status: cached.status,
    statusText: cached.statusText,
    headers,
  });
}

async function handleSnapshot(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  url: URL
): Promise<Response> {
  if (request.method !== 'GET') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { Allow: 'GET' },
    });
  }

  if (!env.BROWSER) {
    return jsonResponse(
      {
        error: 'Browser Run is not configured',
        detail: 'Add a browser binding named BROWSER in wrangler.jsonc.',
      },
      503
    );
  }

  const id = decodeURIComponent(
    url.pathname.slice('/api/snapshot/'.length).replace(/\/+$/, '')
  );
  const target = SNAPSHOT_TARGETS.get(id);

  if (!target) {
    return jsonResponse(
      {
        error: 'Unknown snapshot target',
        available: [...SNAPSHOT_TARGETS.keys()],
      },
      404
    );
  }

  const force = url.searchParams.get('refresh') === '1';
  const cacheKey = snapshotCacheKey(url.origin, id);
  const cache = caches.default;
  const cached = await cache.match(cacheKey);

  if (cached && !force) {
    return cachedResponse(cached, { 'X-Snapshot-Cache': 'hit' });
  }

  if (cached && force) {
    const capturedAt = cached.headers.get('X-Snapshot-Captured-At');
    const ageMs = capturedAt ? Date.now() - Date.parse(capturedAt) : Infinity;
    if (Number.isFinite(ageMs) && ageMs < SNAPSHOT_MIN_REFRESH_MS) {
      return cachedResponse(cached, {
        'X-Snapshot-Cache': 'hit',
        'X-Snapshot-Refresh-Skipped': '1',
      });
    }
  }

  try {
    const shot = await env.BROWSER.quickAction('screenshot', {
      url: target.url,
      viewport: SNAPSHOT_VIEWPORT,
      screenshotOptions: {
        type: 'jpeg',
        quality: 84,
      },
      gotoOptions: {
        waitUntil: 'networkidle2',
        timeout: 45_000,
      },
      waitForTimeout: 1_500,
      addStyleTag: [
        {
          content:
            'html{scrollbar-width:none!important}::-webkit-scrollbar{display:none!important}',
        },
      ],
      userAgent: SNAPSHOT_USER_AGENT,
    });

    if (!shot.ok) {
      const detail = (await shot.text()).slice(0, 500);
      throw new Error(`Browser Run returned ${shot.status}: ${detail}`);
    }

    const body = await shot.arrayBuffer();
    const capturedAt = new Date().toISOString();
    const contentType = shot.headers.get('content-type') || 'image/jpeg';

    const responseHeaders = new Headers({
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
      'X-Snapshot-Id': target.id,
      'X-Snapshot-Source': target.url,
      'X-Snapshot-Captured-At': capturedAt,
      'X-Snapshot-Cache': 'miss',
    });

    const response = new Response(body, {
      status: 200,
      headers: responseHeaders,
    });

    const cacheHeaders = new Headers(responseHeaders);
    cacheHeaders.set(
      'Cache-Control',
      `public, max-age=${SNAPSHOT_TTL_SECONDS}, s-maxage=${SNAPSHOT_TTL_SECONDS}`
    );
    const cacheResponse = new Response(body, {
      status: 200,
      headers: cacheHeaders,
    });
    ctx.waitUntil(cache.put(cacheKey, cacheResponse));

    return response;
  } catch (error) {
    const detail = errorMessage(error);

    if (cached) {
      return cachedResponse(cached, {
        'X-Snapshot-Cache': 'hit',
        'X-Snapshot-Stale': '1',
        'X-Snapshot-Warning': detail.replace(/[\r\n]+/g, ' ').slice(0, 300),
      });
    }

    return jsonResponse(
      {
        error: 'Snapshot capture failed',
        id: target.id,
        detail,
      },
      503
    );
  }
}

async function handleSnapshotIndex(url: URL): Promise<Response> {
  const cache = caches.default;
  const targets = await Promise.all(
    [...SNAPSHOT_TARGETS.values()].map(async (target) => {
      const cached = await cache.match(snapshotCacheKey(url.origin, target.id));
      return {
        id: target.id,
        url: target.url,
        fallback: target.image,
        cached: Boolean(cached),
        capturedAt: cached?.headers.get('X-Snapshot-Captured-At') ?? null,
      };
    })
  );

  return jsonResponse({
    ttlSeconds: SNAPSHOT_TTL_SECONDS,
    viewport: SNAPSHOT_VIEWPORT,
    targets,
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    const addSecurityHeaders = (res: Response): Response => {
      const headers = new Headers(res.headers);
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('X-Frame-Options', 'DENY');
      headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
      headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers,
      });
    };

    if (url.pathname === '/api/snapshot' || url.pathname === '/api/snapshot/') {
      return handleSnapshotIndex(url);
    }

    if (url.pathname.startsWith('/api/snapshot/')) {
      return handleSnapshot(request, env, ctx, url);
    }

    if (url.pathname === '/api/health') {
      const cf = (request as any).cf || {};
      const payload = {
        status: 'healthy',
        architect: 'Abdullah Ajaj',
        role: 'Full-Stack Architect',
        edge_datacenter: cf.colo || 'GLOBAL',
        city: cf.city || 'Edge Node',
        country: cf.country || 'Global',
        asn: cf.asn || 'Cloudflare Anycast',
        httpProtocol: cf.httpProtocol || 'HTTP/3 (QUIC)',
        timestamp: new Date().toISOString(),
      };

      return new Response(JSON.stringify(payload, null, 2), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    if (url.pathname === '/api/contact' && request.method === 'POST') {
      try {
        const body = (await request.json()) as { name?: string; email?: string; message?: string };
        const { name, email, message } = body;

        if (!name || !email || !message) {
          return new Response(
            JSON.stringify({ success: false, error: 'All fields are required.' }),
            {
              status: 400,
              headers: { 'Content-Type': 'application/json' },
            }
          );
        }

        if (name.length > 100 || email.length > 100 || message.length > 2000) {
          return new Response(
            JSON.stringify({ success: false, error: 'Input exceeds maximum allowed length.' }),
            {
              status: 400,
              headers: { 'Content-Type': 'application/json' },
            }
          );
        }

        console.log(`[Contact Form Received] From: ${name} <${email}>: ${message.slice(0, 100)}...`);

        return new Response(
          JSON.stringify({
            success: true,
            message: 'Your message has been received! Abdullah will get back to you shortly.',
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      } catch (err: any) {
        return new Response(
          JSON.stringify({ success: false, error: 'Invalid JSON request payload.' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
    }

    try {
      const assetResponse = await env.ASSETS.fetch(request);
      return addSecurityHeaders(assetResponse);
    } catch (e: any) {
      return new Response('Edge Asset Fetch Error', { status: 500 });
    }
  },
};
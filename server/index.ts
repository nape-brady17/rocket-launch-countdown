import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const LL_API_BASE = 'https://ll.thespacedevs.com/2.3.0';
const LLDEV_API_BASE = 'https://lldev.thespacedevs.com/2.3.0';
const PORT = parseInt(process.env.PORT || '3001', 10);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, '..', 'dist');

const MIME: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

const TTL_MS = 20 * 60 * 1000;

interface CacheEntry {
  data: unknown;
  status: number;
  fetchedAt: number;
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<CacheEntry>>();
let rateLimitedUntil = 0;

function serveStatic(res: http.ServerResponse, filePath: string): void {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      fs.readFile(path.join(DIST, 'index.html'), (err2, data2) => {
        if (err2) {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end('Internal error');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(data2);
      });
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

function rewriteUrls(data: unknown): unknown {
  if (!data || typeof data !== 'object') return data;
  const obj = data as Record<string, unknown>;

  if (obj.next && typeof obj.next === 'string') {
    obj.next = obj.next.replace(LL_API_BASE, '').replace(LLDEV_API_BASE, '');
  }
  if (obj.previous && typeof obj.previous === 'string') {
    obj.previous = obj.previous.replace(LL_API_BASE, '').replace(LLDEV_API_BASE, '');
  }

  return obj;
}

function makeEmptyPage(): CacheEntry {
  return {
    data: { count: 0, next: null, previous: null, results: [] },
    status: 200,
    fetchedAt: Date.now(),
  };
}

async function fetchFrom(base: string, path: string, label: string): Promise<CacheEntry> {
  const url = `${base}${path}`;
  const res = await fetch(url, { mode: 'cors' });
  const data = await res.json();

  if (!res.ok) {
    throw new Error(`${label} API error ${res.status}: ${JSON.stringify(data)}`);
  }

  return { data, status: res.status, fetchedAt: Date.now() };
}

async function fetchLL(path: string): Promise<{ entry: CacheEntry; source: string }> {
  if (Date.now() < rateLimitedUntil) {
    console.warn('LL rate limited, using lldev fallback');
    const entry = await fetchFrom(LLDEV_API_BASE, path, 'lldev');
    return { entry, source: 'fallback' };
  }

  try {
    const entry = await fetchFrom(LL_API_BASE, path, 'LL');
    return { entry, source: 'live' };
  } catch (err) {
    const message = String(err);
    if (message.includes('429')) {
      rateLimitedUntil = Date.now() + 3600 * 1000;
      console.warn(`LL rate limited, falling back to lldev until ${new Date(rateLimitedUntil).toISOString()}`);
      try {
        const entry = await fetchFrom(LLDEV_API_BASE, path, 'lldev');
        return { entry, source: 'fallback' };
      } catch (lldevErr) {
        throw new Error(`LL rate limited and lldev fallback failed: ${String(lldevErr)}`);
      }
    }
    throw err;
  }
}

async function serveFromLL(path: string): Promise<{ entry: CacheEntry; source: string }> {
  const cached = cache.get(path);

  if (cached && Date.now() - cached.fetchedAt < TTL_MS) {
    return { entry: cached, source: 'cache' };
  }

  if (inflight.has(path)) {
    const entry = await inflight.get(path)!;
    return { entry, source: 'cache' };
  }

  inflight.set(path, new Promise(() => {})); // placeholder

  const promise = (async (): Promise<{ entry: CacheEntry; source: string }> => {
    try {
      const { entry, source } = await fetchLL(path);
      const rewritten = { ...entry, data: rewriteUrls(entry.data) };
      cache.set(path, rewritten);
      return { entry: rewritten, source };
    } catch (err) {
      if (cached) {
        console.warn(`LL API error for ${path}, serving stale cache`);
        return { entry: cached, source: 'stale' };
      }
      const empty = makeEmptyPage();
      cache.set(path, empty);
      return { entry: empty, source: 'empty' };
    }
  })();

  inflight.set(path, promise.then(r => r.entry));
  const result = await promise;
  inflight.delete(path);
  return result;
}

const server = http.createServer(async (req, res) => {
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };

  if (req.method === 'OPTIONS') {
    res.writeHead(204, cors);
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    res.writeHead(405, { ...cors, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const url = new URL(req.url!, `http://${req.headers.host}`);
  const llPath = url.pathname.replace(/^\/api/, '') + url.search;

  if (url.pathname.startsWith('/api')) {
    try {
      const { entry, source } = await serveFromLL(llPath);
      res.writeHead(entry.status, {
        ...cors,
        'Content-Type': 'application/json',
        'X-Data-Source': source,
      });
      res.end(JSON.stringify(entry.data));
    } catch (err) {
      console.error(`Error serving ${llPath}:`, err);
      res.writeHead(502, { ...cors, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Failed to fetch launch data', details: String(err) }));
    }
    return;
  }

  const filePath = url.pathname === '/' ? '/index.html' : url.pathname;
  serveStatic(res, path.join(DIST, filePath));
});

server.listen(PORT, () => {
  console.log(`Rocket launch cache server running on http://localhost:${PORT}`);
  console.log(`Cache TTL: ${TTL_MS / 60000} minutes`);
});

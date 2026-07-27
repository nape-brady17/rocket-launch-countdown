import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const LL_API_BASE = 'https://ll.thespacedevs.com/2.3.0';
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

const LL_ORIGIN = new URL(LL_API_BASE).origin;
const TTL_MS = 20 * 60 * 1000;

interface CacheEntry {
  data: unknown;
  status: number;
  fetchedAt: number;
}

const cache = new Map<string, CacheEntry>();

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
    obj.next = obj.next.replace(LL_ORIGIN, '');
  }
  if (obj.previous && typeof obj.previous === 'string') {
    obj.previous = obj.previous.replace(LL_ORIGIN, '');
  }

  return obj;
}

async function fetchLL(path: string): Promise<CacheEntry> {
  const url = `${LL_API_BASE}${path}`;
  const res = await fetch(url, { mode: 'cors' });
  const data = await res.json();

  if (!res.ok) {
    throw new Error(`LL API error ${res.status}: ${JSON.stringify(data)}`);
  }

  return {
    data,
    status: res.status,
    fetchedAt: Date.now(),
  };
}

async function serveFromLL(path: string): Promise<{ entry: CacheEntry; fromCache: boolean }> {
  const cached = cache.get(path);

  if (cached && Date.now() - cached.fetchedAt < TTL_MS) {
    return { entry: cached, fromCache: true };
  }

  try {
    const entry = await fetchLL(path);
    const rewritten = {
      ...entry,
      data: rewriteUrls(entry.data),
    };
    cache.set(path, rewritten);
    return { entry: rewritten, fromCache: false };
  } catch (err) {
    if (cached) {
      console.warn(`LL API error for ${path}, serving stale cache`);
      return { entry: cached, fromCache: true };
    }
    throw err;
  }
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
      const { entry, fromCache } = await serveFromLL(llPath);
      res.writeHead(entry.status, {
        ...cors,
        'Content-Type': 'application/json',
        'X-Cache': fromCache ? 'HIT' : 'MISS',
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

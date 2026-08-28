/**
 * @local/dsh-manju-director — host half
 * 提供漫剧工程的只读数据面：
 *   GET /manju-director/projects  列出可用工程
 *   GET /manju-director/manifest  读取某个 manifest.json
 *   GET /manju-director/file      安全读取媒体/文本文件
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, resolve, extname, sep } from 'node:path';

export const name = 'manju-director';
export const inject = ['webServer'];

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.json': 'application/json; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.ass': 'text/plain; charset=utf-8',
};

function text(value) {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function sendJson(res, status, value) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(value));
}

function sendError(res, status, message) {
  sendJson(res, status, { ok: false, error: message });
}

function roots() {
  const raw = process.env.MANJU_PLUGIN_ROOTS || '/Volumes/ExpansionDock/Code/漫剧';
  return raw.split(',').map(item => item.trim()).filter(Boolean).map(item => resolve(item));
}

async function exists(path) {
  try { await stat(path); return true; } catch { return false; }
}

function isInsideRoot(path, root) {
  const normalizedRoot = root.endsWith(sep) ? root : root + sep;
  return path === root || path.startsWith(normalizedRoot);
}

function ensureAllowed(path) {
  const resolved = resolve(path);
  const root = roots().find(item => isInsideRoot(resolved, item));
  if (!root) throw new Error('path outside allowed roots');
  return resolved;
}

async function listProjects(root) {
  const projects = [];
  if (await exists(join(root, 'pipeline', '04-storyboard'))) {
    projects.push({ name: 'pipeline', path: join(root, 'pipeline'), kind: 'pipeline' });
  }
  let entries = [];
  try { entries = await readdir(root, { withFileTypes: true }); } catch {}
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dir = join(root, entry.name);
    if (await exists(join(dir, 'manifest.json'))) {
      projects.push({ name: entry.name, path: dir, kind: 'output' });
    }
  }
  return projects;
}

export function apply(ctx) {
  const webServer = ctx.get('webServer');
  if (webServer === undefined) {
    ctx.logger?.warn?.('manju-director: webServer unavailable; GUI API disabled');
    return;
  }

  ctx.effect(() => webServer.register({
    kind: 'exact',
    path: '/manju-director/projects',
    async handler(_req, res) {
      try {
        const rootsList = roots();
        const projects = [];
        for (const root of rootsList) {
          projects.push(...await listProjects(root));
        }
        sendJson(res, 200, { ok: true, roots: rootsList, projects });
      } catch (error) {
        sendError(res, 500, text(error?.message) || '读取工程失败');
      }
    },
  }), 'manju-director: projects route');

  ctx.effect(() => webServer.register({
    kind: 'exact',
    path: '/manju-director/manifest',
    async handler(req, res) {
      try {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const path = ensureAllowed(url.searchParams.get('path') || '');
        const manifestPath = join(path, 'manifest.json');
        if (!await exists(manifestPath)) throw new Error('manifest.json not found');
        const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
        const previewPath = join(path, 'preview.html');
        sendJson(res, 200, {
          ok: true,
          path,
          manifest,
          preview: await exists(previewPath) ? previewPath : null,
        });
      } catch (error) {
        sendError(res, 400, text(error?.message) || 'manifest 读取失败');
      }
    },
  }), 'manju-director: manifest route');

  ctx.effect(() => webServer.register({
    kind: 'exact',
    path: '/manju-director/file',
    async handler(req, res) {
      try {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const path = ensureAllowed(url.searchParams.get('path') || '');
        const type = MIME[extname(path).toLowerCase()] || 'application/octet-stream';
        const body = await readFile(path);
        res.writeHead(200, {
          'content-type': type,
          'cache-control': 'no-store',
        });
        res.end(body);
      } catch (error) {
        sendError(res, 400, text(error?.message) || '文件读取失败');
      }
    },
  }), 'manju-director: file route');
}

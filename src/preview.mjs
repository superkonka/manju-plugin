/**
 * 交互式预览页生成器
 * 输出 preview.html，展示每镜状态、失败原因、图片/视频和下载入口。
 */
import { writeFile, readFile } from 'node:fs/promises';
import { resolve, relative, dirname, basename } from 'node:path';

export function escapeHtml(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function relPath(from, to) {
  if (!to) return '';
  try { return relative(from, to); } catch { return basename(to); }
}

export async function generatePreview({ manifest, outputDir, title = '漫剧导演预览', outputFile = 'preview.html' }) {
  const dir = resolve(outputDir);
  const shots = manifest?.shots || [];
  const cards = shots.map((shot, idx) => {
    const status = shot.status || 'unknown';
    const img = relPath(dir, shot.image_path);
    const vid = relPath(dir, shot.video_path);
    const media = [];
    if (img) media.push(`<img src="${escapeHtml(img)}" style="max-width:320px;border-radius:8px"/>`);
    if (vid) media.push(`<video src="${escapeHtml(vid)}" controls style="max-width:320px;border-radius:8px"/>`);
    const badge = status === 'video_ok' ? '#16a34a'
      : status === 'composed' ? '#2563eb'
      : status === 'image_ok' ? '#f59e0b'
      : status === 'failed' ? '#dc2626' : '#6b7280';
    return `
      <div class="card" data-status="${escapeHtml(status)}">
        <h3>Shot ${idx + 1} <span class="badge" style="background:${badge}">${escapeHtml(status)}</span></h3>
        <p>${escapeHtml(shot.description || '')}</p>
        <div class="media">${media.join('')}</div>
        ${shot.error ? `<p class="error">${escapeHtml(shot.error)}</p>` : ''}
        <div class="actions">
          <button onclick="filterBy('all')">全部</button>
          <button onclick="filterBy('failed')">只看失败</button>
          ${img ? `<a href="${escapeHtml(img)}" download>下载图片</a>` : ''}
          ${vid ? `<a href="${escapeHtml(vid)}" download>下载视频</a>` : ''}
        </div>
      </div>`;
  }).join('');

  const html = `<!doctype html><html lang="zh"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
  <style>
    body{font-family:system-ui,sans-serif;background:#f3f4f6;margin:0;padding:24px}
    .grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(360px,1fr))}
    .card{background:#fff;border-radius:12px;padding:16px;border:1px solid #e5e7eb}
    .badge{color:#fff;border-radius:999px;padding:2px 10px;font-size:12px}
    .media{display:flex;gap:12px;flex-wrap:wrap;margin:12px 0}
    .error{color:#dc2626;font-size:14px}
    .toolbar{display:flex;gap:8px;margin-bottom:16px}
    button,a{font-size:14px;padding:6px 10px;border-radius:8px;border:1px solid #d1d5db;background:#fff;cursor:pointer;text-decoration:none;color:#111827}
  </style></head><body>
  <h1>${escapeHtml(title)}</h1>
  <div class="toolbar">
    <button onclick="filterBy('all')">全部</button>
    <button onclick="filterBy('failed')">只看失败</button>
    <button onclick="filterBy('image_ok')">仅关键帧</button>
    <button onclick="filterBy('video_ok')">已出视频</button>
  </div>
  <div class="grid">${cards}</div>
  <script>
    function filterBy(status){
      document.querySelectorAll('.card').forEach(c=>{
        c.style.display = status==='all'||c.dataset.status===status ? '' : 'none';
      });
    }
  </script></body></html>`;

  const outPath = resolve(dir, outputFile);
  await writeFile(outPath, html);
  return outPath;
}

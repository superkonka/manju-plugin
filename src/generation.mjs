/**
 * Kling 生成任务执行层
 * - image / video / element 的 payload 构建
 * - submit → poll → download 全流程
 * - 支持注入 transport 以便单元测试
 */
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { klingGet, klingPost, requireToken } from './manju-kling-client.mjs';

export const ENDPOINTS = {
  IMAGE: '/v1/images/generations',
  IMAGE_OMNI: '/v1/images/omni-image',
  VIDEO_OMNI: '/v1/videos/omni-video',
  MOTION: '/v1/videos/motion-control',
  ELEMENT: '/v1/general/advanced-custom-elements',
  COSTS: '/account/costs'
};

function isHttpUrl(s) {
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function readMediaValue(pathOrUrl) {
  if (!pathOrUrl) return undefined;
  const s = String(pathOrUrl).trim();
  if (isHttpUrl(s)) return s;
  const buf = await readFile(resolve(s));
  return buf.toString('base64');
}

export function buildImageRequest({
  model = 'kling-v3-omni',
  prompt,
  aspectRatio = 'auto',
  resolution = '2k',
  elementIds = [],
  n = 1
} = {}) {
  const isOmni = model === 'kling-v3-omni' || model === 'kling-image-o1';
  const payload = { model_name: model, prompt, callback_url: '' };
  if (isOmni) {
    payload.resolution = String(resolution).toLowerCase();
    payload.aspect_ratio = String(aspectRatio).toLowerCase();
    payload.result_type = 'single';
    payload.n = n;
    if (elementIds.length) {
      payload.element_list = elementIds.map(id => ({ element_id: String(id) }));
    }
  } else {
    payload.n = n;
    payload.aspect_ratio = aspectRatio;
    payload.resolution = resolution;
  }
  return {
    api: isOmni ? ENDPOINTS.IMAGE_OMNI : ENDPOINTS.IMAGE,
    payload
  };
}

export function buildVideoRequest({
  model = 'kling-v3-omni',
  prompt = 'subtle cinematic motion',
  image,
  duration = 5,
  aspectRatio,
  enableAudio = false,
  elementIds = []
} = {}) {
  if (!image) throw new Error('video generation requires --image');
  const payload = {
    model_name: model,
    prompt,
    callback_url: '',
    duration: String(duration),
    multi_shot: false
  };
  if (aspectRatio) payload.aspect_ratio = aspectRatio;
  if (enableAudio) payload.enable_audio = true;
  if (elementIds.length) payload.element_list = elementIds.map(id => ({ element_id: String(id) }));
  payload.image_list = [{ image_url: image, type: 'first_frame' }];
  return {
    api: ENDPOINTS.VIDEO_OMNI,
    payload
  };
}

export function buildElementCreateRequest({ name, description = '', image }) {
  if (!name) throw new Error('element create requires --name');
  if (!image) throw new Error('element create requires --image');
  return {
    api: ENDPOINTS.ELEMENT,
    payload: {
      element_name: name,
      element_description: description,
      reference_type: 'image_refer',
      callback_url: '',
      element_image_list: { frontal_image: image }
    }
  };
}

export function collectImageUrls(result) {
  const urls = [];
  for (const key of ['images', 'series_images']) {
    const arr = result?.[key];
    if (Array.isArray(arr)) {
      for (const item of arr) if (item?.url) urls.push(item.url);
    }
  }
  if (!urls.length && result?.url) urls.push(result.url);
  return urls;
}

export function collectVideoUrl(result) {
  const videos = result?.videos || [];
  return videos[0]?.url || null;
}

export async function downloadFile(url, outPath, { fetchFn = fetch } = {}) {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(dirname(resolve(outPath)), { recursive: true });
  await writeFile(resolve(outPath), buf);
  return resolve(outPath);
}

export function createTransport({ token, get = klingGet, post = klingPost, fetchFn = fetch } = {}) {
  const bearer = token || requireToken();
  return {
    token: bearer,
    async post(path, payload) { return post(path, payload, bearer); },
    async get(path) { return get(path, bearer); },
    fetch: fetchFn
  };
}

export async function submitTask(transport, api, payload) {
  const raw = await transport.post(api, payload);
  const data = raw?.data || raw;
  const taskId = data?.task_id || data?.taskId;
  if (!taskId) throw new Error('API did not return task_id: ' + JSON.stringify(raw));
  return { taskId, status: data.task_status || 'submitted', data, raw };
}

export async function pollTask(transport, api, taskId, { intervalMs = 5000, timeoutMs = 600000 } = {}) {
  const started = Date.now();
  while (true) {
    const raw = await transport.get(`${api}/${taskId}`);
    const data = raw?.data || raw;
    const status = data?.task_status;
    if (status === 'succeed') return data;
    if (status === 'failed') {
      throw new Error('Task failed: ' + (data?.task_status_msg || 'unknown error'));
    }
    if (Date.now() - started > timeoutMs) {
      throw new Error(`Poll timeout after ${timeoutMs}ms`);
    }
    await new Promise(r => setTimeout(r, intervalMs));
  }
}

export async function generateImage(req, transport) {
  const { api, payload } = buildImageRequest(req);
  if (req.mediaValue !== undefined) payload.image = req.mediaValue;
  if (req.dryRun) return { api, payload, taskId: null, paths: [] };
  const submitted = await submitTask(transport, api, payload);
  const done = await pollTask(transport, api, submitted.taskId, req);
  const urls = collectImageUrls(done?.task_result || {});
  if (!urls.length) throw new Error('Task succeeded but returned no image urls');
  const paths = [];
  const outDir = req.outputDir || process.cwd();
  for (let i = 0; i < urls.length; i++) {
    const out = join(outDir, urls.length === 1 ? `${submitted.taskId}.png` : `${submitted.taskId}_${i}.png`);
    paths.push(await downloadFile(urls[i], out, { fetchFn: transport.fetch }));
  }
  return { api, payload, taskId: submitted.taskId, urls, paths };
}

export async function generateVideo(req, transport) {
  const image = req.imageValue ?? await readMediaValue(req.image);
  const { api, payload } = buildVideoRequest({ ...req, image });
  if (req.dryRun) return { api, payload, taskId: null, paths: [] };
  const submitted = await submitTask(transport, api, payload);
  const done = await pollTask(transport, api, submitted.taskId, req);
  const url = collectVideoUrl(done?.task_result || {});
  if (!url) throw new Error('Task succeeded but returned no video url');
  const outDir = req.outputDir || process.cwd();
  const out = join(outDir, `${submitted.taskId}.mp4`);
  const path = await downloadFile(url, out, { fetchFn: transport.fetch });
  return { api, payload, taskId: submitted.taskId, url, paths: [path] };
}

export async function createElement(req, transport) {
  const image = req.imageValue ?? await readMediaValue(req.image);
  const { api, payload } = buildElementCreateRequest({ ...req, image });
  if (req.dryRun) return { api, payload, taskId: null, elementId: null };
  const submitted = await submitTask(transport, api, payload);
  const done = await pollTask(transport, api, submitted.taskId, req);
  const elementId = done?.task_result?.elements?.[0]?.element_id || null;
  return { api, payload, taskId: submitted.taskId, elementId };
}
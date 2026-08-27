import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const STATUS = {
  PENDING: 'pending',
  IMAGE_OK: 'image_ok',
  VIDEO_OK: 'video_ok',
  COMPOSED: 'composed',
  FAILED: 'failed',
  SKIPPED: 'skipped'
};

export class ManjuManifest {
  constructor(outputDir) {
    this.outputDir = outputDir;
    this.path = resolve(outputDir, 'manifest.json');
    this.data = null;
  }

  static async load(outputDir) {
    const m = new ManjuManifest(outputDir);
    try {
      m.data = JSON.parse(await readFile(m.path, 'utf8'));
    } catch {
      m.data = { shots: [], elements: [], createdAt: new Date().toISOString() };
    }
    if (!Array.isArray(m.data.shots)) m.data.shots = [];
    return m;
  }

  async save() {
    this.data.updatedAt = new Date().toISOString();
    await writeFile(this.path, JSON.stringify(this.data, null, 2));
    return this.path;
  }

  getShot(index) { return this.data.shots[index]; }
  setShot(index, shot) { this.data.shots[index] = shot; }
  addShot(shot) { this.data.shots.push({ status: STATUS.PENDING, ...shot }); return this.data.shots.length - 1; }

  markImageOk(index, imagePath) {
    const s = this.getShot(index);
    s.image_path = imagePath;
    s.status = STATUS.IMAGE_OK;
    delete s.error;
  }

  markVideoOk(index, videoPath) {
    const s = this.getShot(index);
    s.video_path = videoPath;
    s.status = STATUS.VIDEO_OK;
    delete s.error;
  }

  markFailed(index, errMsg, category) {
    const s = this.getShot(index);
    s.error = errMsg;
    s.errorCategory = category || 'UNKNOWN';
    s.retries = (s.retries || 0) + 1;
    s.status = STATUS.FAILED;
  }

  needsRetry(index, maxRetries = 2) {
    const s = this.getShot(index);
    return !s || ['failed', 'image_only'].includes(s.status) && (s.retries || 0) < maxRetries;
  }

  listRetryable(maxRetries = 2) {
    return this.data.shots.map((s, i) => ({ index: i, shot: s }))
      .filter(({ shot }) => this.needsRetry(0 + this._idxFromShot(shot), maxRetries));
  }

  _idxFromShot(shot) { return this.data.shots.indexOf(shot); }

  summary() {
    const total = this.data.shots.length;
    const done = this.data.shots.filter(s => [STATUS.VIDEO_OK, STATUS.COMPOSED].includes(s.status)).length;
    const imageOnly = this.data.shots.filter(s => s.status === STATUS.IMAGE_OK).length;
    const failed = this.data.shots.filter(s => s.status === STATUS.FAILED).length;
    return { total, done, imageOnly, failed };
  }

  async transitionIfExpiredUrls(downloadFn) {
    // 占位：若本地文件缺失且远端 URL 过期，可用 downloadFn 恢复
  }
}

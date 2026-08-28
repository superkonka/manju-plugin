import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

function getConfigDir() {
  const explicit = process.env.KLING_STORAGE_ROOT;
  if (explicit) return resolve(explicit);
  return join(process.env.HOME || '', '.config', 'kling');
}

function readApiBase() {
  try {
    const env = readFileSync(join(getConfigDir(), 'kling.env'), 'utf8');
    const m = env.match(/KLING_API_BASE=(.+)/);
    if (m) return m[1].trim();
  } catch {}
  return process.env.KLING_API_BASE || 'https://api-beijing.klingai.com';
}

function readToken() {
  try {
    return readFileSync(join(getConfigDir(), '.token'), 'utf8').trim();
  } catch {}
  return process.env.KLING_TOKEN || '';
}

export function getApiBase() {
  return readApiBase();
}

export function getToken() {
  return readToken();
}

export function requireToken() {
  const token = readToken();
  if (!token) {
    throw new Error('Kling credentials not found. Set KLING_TOKEN or create ~/.config/kling/.token');
  }
  return token;
}

export function makeHeaders(token = requireToken(), extra = {}) {
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    ...extra
  };
}

export async function klingGet(path, token) {
  const url = `${getApiBase()}${path}`;
  const res = await fetch(url, { headers: makeHeaders(token) });
  const text = await res.text();
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status} ${text}`);
  return JSON.parse(text);
}

export async function klingPost(path, payload, token) {
  const url = `${getApiBase()}${path}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: makeHeaders(token),
    body: JSON.stringify(payload)
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`POST ${path} failed: ${res.status} ${text}`);
  return JSON.parse(text);
}

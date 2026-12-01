import AsyncStorage from '@react-native-async-storage/async-storage';

import { api, ApiError } from './api';
import { deleteLocalPhoto, formFile } from './photos';
import type { OutboxItem } from './types';
import { isNetworkError } from './util';

const KEY = 'outbox.v1';

export async function loadOutbox(): Promise<OutboxItem[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const items = raw ? (JSON.parse(raw) as OutboxItem[]) : [];
    // an item that was "sending" when the app was killed goes back to pending
    return items.map((i) => (i.state === 'sending' ? { ...i, state: 'pending' } : i));
  } catch {
    return [];
  }
}

export async function saveOutbox(items: OutboxItem[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(items));
}

export function itemPhotos(item: OutboxItem): string[] {
  return item.kind === 'work' ? item.photos.map((p) => p.uri) : item.receipts.map((r) => r.photo.uri);
}

export function discardFiles(item: OutboxItem) {
  itemPhotos(item).forEach(deleteLocalPhoto);
}

export type SendResult = { ok: true; name: string } | { ok: false; offline: boolean; error: string };

/** Send one outbox item. Retrying is safe: the server de-duplicates on client_ref. */
export async function sendItem(item: OutboxItem): Promise<SendResult> {
  const form = new FormData();
  let method: string;
  if (item.kind === 'work') {
    method = 'infracore_mobile.api.work_update.submit';
    const { project_name: _ignored, ...payload } = item.payload;
    form.append(
      'data',
      JSON.stringify({
        ...payload,
        photo_meta: item.photos.map((p) => ({
          caption: p.caption,
          taken_at: p.takenAt.replace('T', ' ').slice(0, 19),
          latitude: p.latitude,
          longitude: p.longitude,
        })),
      }),
    );
    item.photos.forEach((p, i) => form.append(`photo_${i}`, formFile(p.uri, `site-${i + 1}.jpg`)));
  } else {
    method = 'infracore_mobile.api.expense.submit';
    const { project_name: _ignored, ...payload } = item.payload;
    form.append('data', JSON.stringify(payload));
    item.receipts.forEach((r, i) => form.append(`receipt_${r.line}_${i}`, formFile(r.photo.uri, `receipt-${i + 1}.jpg`)));
  }
  try {
    const res = await api.post<{ name: string }>(method, form);
    return { ok: true, name: res.name };
  } catch (e) {
    if (isNetworkError(e)) return { ok: false, offline: true, error: 'No network. Will send automatically.' };
    const status = e instanceof ApiError ? e.status : 0;
    return { ok: false, offline: status >= 500, error: e instanceof Error ? e.message : String(e) };
  }
}

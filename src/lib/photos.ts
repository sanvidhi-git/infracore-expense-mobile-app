import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

import type { LocalPhoto } from './types';

const MAX_EDGE = 1600; // px, keeps photos ~200-400 KB for site mobile data

function outboxDir(): Directory {
  const dir = new Directory(Paths.document, 'outbox');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

export async function currentPosition(): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
    const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
  } catch {
    return null;
  }
}

/** Take a photo (or pick one), shrink it, and copy it into the app's outbox folder. */
export async function capturePhoto(source: 'camera' | 'gallery'): Promise<LocalPhoto | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera permission is needed to take photos.');
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];

  const ctx = ImageManipulator.manipulate(asset.uri);
  if (asset.width && asset.height && Math.max(asset.width, asset.height) > MAX_EDGE) {
    ctx.resize(asset.width >= asset.height ? { width: MAX_EDGE } : { height: MAX_EDGE });
  }
  const rendered = await ctx.renderAsync();
  const saved = await rendered.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });

  const target = new File(outboxDir(), `${Date.now()}-${Math.round(Math.random() * 1e6)}.jpg`);
  new File(saved.uri).move(target);

  const pos = await currentPosition();
  return { uri: target.uri, takenAt: new Date().toISOString(), latitude: pos?.latitude, longitude: pos?.longitude };
}

export function deleteLocalPhoto(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

export function formFile(uri: string, name: string) {
  // React Native's FormData accepts {uri, name, type} objects for file parts.
  return { uri, name, type: 'image/jpeg' } as unknown as Blob;
}

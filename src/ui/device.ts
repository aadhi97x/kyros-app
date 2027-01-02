/** The phone's own things: pictures, where it is, calls, maps and other apps. */

import { Linking, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Location from 'expo-location';
import * as WebBrowser from 'expo-web-browser';
import { api, ApiError, BASE_URL } from '@/api/client';

/** Lets the person choose a picture and uploads a small copy. Null when they change their mind. */
export async function pickPicture(kind: 'PLAYER_PHOTO'): Promise<{ file: string; url: string } | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1] });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;
  const small = await ImageManipulator.manipulate(asset.uri).resize({ width: 600 }).renderAsync();
  const { base64 } = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  return api.post('/api/v1/files', { kind, base64 });
}

/** Where the phone is, or an error that says what to do. */
export async function whereAmI() {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new ApiError('FORBIDDEN', 'Allow Kyros to use your location in your settings, then try again.');
  try {
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: coords.latitude, longitude: coords.longitude, accuracyM: coords.accuracy ?? undefined };
  } catch {
    throw new ApiError('INTERNAL', 'Could not find where you are. Turn location on and try again.');
  }
}

export const callNumber = (phone: string) => void Linking.openURL(`tel:${phone}`);
export const whatsApp = (phone: string) => void Linking.openURL(`https://wa.me/${phone.replace(/\D/g, '')}`);
export const showOnMap = (place: { latitude: number; longitude: number }) =>
  void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`);

/** A page of the web site, such as the privacy notice. */
export const openSite = (path: string) => openPage(new URL(path, BASE_URL).toString());

export async function openPage(url: string): Promise<void> {
  // A browser blocks a new window that opens after waiting for an answer.
  if (Platform.OS === 'web') globalThis.location.assign(url);
  else await WebBrowser.openBrowserAsync(url);
}

import { Capacitor } from '@capacitor/core';

export const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/+$/, '');

/**
 * Push needs Firebase's google-services.json in the Android build and the Push capability in
 * Xcode; without them registering crashes, so it stays off until a build sets VITE_PUSH_ENABLED.
 */
export const PUSH_ENABLED =
  Capacitor.isNativePlatform() && import.meta.env.VITE_PUSH_ENABLED === 'true' && !!API_URL;

/** Xcode debug builds get sandbox APNs tokens. */
export const IOS_SANDBOX = import.meta.env.VITE_APNS_SANDBOX === 'true';

export function platform(): 'android' | 'ios' | 'ios-sandbox' {
  if (Capacitor.getPlatform() === 'ios') return IOS_SANDBOX ? 'ios-sandbox' : 'ios';
  return 'android';
}

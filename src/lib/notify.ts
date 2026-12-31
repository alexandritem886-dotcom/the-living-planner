export type NotificationChannel = 'service-worker' | 'page' | 'unsupported';

export function notificationIconUrl(): string {
  const base = (import.meta.env.BASE_URL || '/').endsWith('/') ? import.meta.env.BASE_URL || '/' : `${import.meta.env.BASE_URL}/`;
  return `${base}icons/icon-192.png`;
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export interface SystemNotificationPayload {
  body: string;
  tag?: string;
  data?: Record<string, unknown>;
}

/**
 * Prefers the service worker's showNotification (required on Android Chrome and works in installed
 * PWAs) and falls back to the page Notification constructor. Never throws.
 */
export async function showSystemNotification(title: string, payload: SystemNotificationPayload): Promise<NotificationChannel> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return 'unsupported';
  const icon = notificationIconUrl();
  const options: NotificationOptions & { badge?: string } = {
    body: payload.body,
    tag: payload.tag,
    icon,
    badge: icon,
    data: payload.data ?? {},
  };

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, options);
        return 'service-worker';
      }
    }
  } catch {
    // Fall back to a page-level notification below.
  }

  try {
    // eslint-disable-next-line no-new
    new Notification(title, options);
    return 'page';
  } catch {
    return 'unsupported';
  }
}

export function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return Promise.resolve('unsupported');
  if (Notification.permission === 'granted') return Promise.resolve('granted');
  try {
    return Notification.requestPermission();
  } catch {
    return Promise.resolve(Notification.permission);
  }
}

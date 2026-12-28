export type PwaEvent =
  | { type: 'need-refresh' }
  | { type: 'offline-ready' }
  | { type: 'registered' }
  | { type: 'register-error'; message: string };

type PwaListener = (event: PwaEvent) => void;

class PwaBridge {
  private listeners = new Set<PwaListener>();
  private updateHandler: ((reload?: boolean) => Promise<void>) | null = null;
  private registration: ServiceWorkerRegistration | null = null;

  reset(): void {
    this.listeners.clear();
    this.updateHandler = null;
    this.registration = null;
  }

  subscribe(listener: PwaListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: PwaEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // A single listener must never break service-worker registration.
      }
    });
  }

  setUpdateHandler(handler: ((reload?: boolean) => Promise<void>) | null): void {
    this.updateHandler = handler;
  }

  async applyUpdate(): Promise<void> {
    if (!this.updateHandler) return;
    await this.updateHandler(true);
  }

  setRegistration(registration: ServiceWorkerRegistration | null): void {
    this.registration = registration;
    this.emit({ type: 'registered' });
  }

  getRegistration(): ServiceWorkerRegistration | null {
    return this.registration;
  }

  async checkForUpdate(): Promise<boolean> {
    if (!this.registration) return false;
    await this.registration.update();
    return true;
  }
}

export const pwaBridge = new PwaBridge();

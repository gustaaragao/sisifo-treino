import type { ToastMessage } from '@/types/models';
import { uid } from '@/utils/id';

type ToastListener = (toasts: ToastMessage[]) => void;

const listeners = new Set<ToastListener>();
let activeToasts: ToastMessage[] = [];
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function emit(): void {
  const snapshot = [...activeToasts];
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export function subscribeToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  listener([...activeToasts]);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissToast(id: string): void {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
  activeToasts = activeToasts.filter((t) => t.id !== id);
  emit();
}

export function showToast(message: string, isError = false, durationMs = 2800): string {
  const id = uid('toast');
  activeToasts = [...activeToasts.slice(-2), { id, message, isError }];
  emit();

  const timer = setTimeout(() => {
    dismissToast(id);
  }, durationMs);
  timers.set(id, timer);
  return id;
}

export function clearAllToasts(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  activeToasts = [];
  emit();
}

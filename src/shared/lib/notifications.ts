import { toast } from "sonner";

const DEFAULT_TOAST_OPTIONS = {
  duration: 5000,
  position: "bottom-right",
  closeButton: true,
} as const;

export function dismissToast(id: string | number): void {
  toast.dismiss(id);
}

export function showSuccess(message: string, description?: string): string | number {
  return toast.success(message, {
    ...DEFAULT_TOAST_OPTIONS,
    ...(description !== undefined ? { description } : {}),
    style: {
      background: "#ECFDF5",
      color: "#065F46",
      border: "1px solid #34D399",
    },
  });
}

export function showError(message: string, description?: string): string | number {
  return toast.error(message, {
    ...DEFAULT_TOAST_OPTIONS,
    ...(description !== undefined ? { description } : {}),
    style: {
      background: "#ffe6e6",
      color: "#991B1B",
      border: "1px solid #EF4444",
    },
  });
}

export function showInfo(message: string, description?: string): string | number {
  return toast.info(message, {
    ...DEFAULT_TOAST_OPTIONS,
    ...(description !== undefined ? { description } : {}),
    style: {
      background: "#EFF6FF",
      color: "#1D4ED8",
      border: "1px solid #3B82F6",
    },
  });
}

export function showWarning(message: string, description?: string): string | number {
  return toast.warning(message, {
    ...DEFAULT_TOAST_OPTIONS,
    ...(description !== undefined ? { description } : {}),
    style: {
      background: "#FFFBEB",
      color: "#92400E",
      border: "1px solid #F59E0B",
    },
  });
}

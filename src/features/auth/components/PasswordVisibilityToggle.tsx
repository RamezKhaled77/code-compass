"use client";

import { Eye, EyeOff } from "lucide-react";

import { AUTH_COPY } from "@/features/auth/constants";

type PasswordVisibilityToggleProps = {
  visible: boolean;
  disabled: boolean;
  controls: string;
  onToggle: () => void;
};

export function PasswordVisibilityToggle({
  visible,
  disabled,
  controls,
  onToggle,
}: PasswordVisibilityToggleProps) {
  return (
    <button
      type="button"
      aria-label={visible ? AUTH_COPY.fields.hidePasswordLabel : AUTH_COPY.fields.showPasswordLabel}
      aria-pressed={visible}
      aria-controls={controls}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onToggle}
      className="absolute inset-y-0 right-0 flex min-h-11 w-11 cursor-pointer items-center justify-center rounded-r-md text-muted-foreground transition-colors duration-200 ease-out hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none lg:min-h-9 lg:w-10"
    >
      {visible ? (
        <EyeOff aria-hidden="true" className="size-4" />
      ) : (
        <Eye aria-hidden="true" className="size-4" />
      )}
    </button>
  );
}

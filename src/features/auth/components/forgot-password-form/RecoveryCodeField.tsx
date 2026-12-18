"use client";

import { useId } from "react";

import { AUTH_COPY, AUTH_INPUT_CLASS_NAME } from "@/features/auth/constants";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/utils";

type RecoveryCodeFieldProps = {
  defaultValue: string;
  disabled: boolean;
  error: string | undefined;
};

export function RecoveryCodeField({ defaultValue, disabled, error }: RecoveryCodeFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="font-semibold">
        {AUTH_COPY.fields.recoveryCodeLabel}
      </Label>
      <Input
        id={id}
        name="recoveryCode"
        type="text"
        required
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        dir="ltr"
        defaultValue={defaultValue}
        placeholder={AUTH_COPY.fields.recoveryCodePlaceholder}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={hintId}
        className={cn(AUTH_INPUT_CLASS_NAME, "font-mono tracking-[0.04em]")}
      />
      <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
        {AUTH_COPY.fields.recoveryCodeHint}
      </p>
    </div>
  );
}

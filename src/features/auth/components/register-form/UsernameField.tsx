"use client";

import { useId } from "react";

import { AUTH_COPY, AUTH_INPUT_CLASS_NAME, USERNAME_RULES } from "@/features/auth/constants";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";

type UsernameFieldProps = {
  defaultValue: string;
  disabled: boolean;
  error: string | undefined;
};

export function UsernameField({ defaultValue, disabled, error }: UsernameFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="font-semibold">
        {AUTH_COPY.fields.usernameLabel}
      </Label>
      <Input
        id={id}
        name="username"
        type="text"
        required
        minLength={USERNAME_RULES.minLength}
        maxLength={USERNAME_RULES.maxLength}
        pattern={USERNAME_RULES.pattern.source}
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        defaultValue={defaultValue}
        placeholder={AUTH_COPY.fields.usernamePlaceholder}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={hintId}
        className={AUTH_INPUT_CLASS_NAME}
      />
      <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
        {AUTH_COPY.fields.usernameHint}
      </p>
    </div>
  );
}

"use client";

import { useId, useState } from "react";

import { PasswordVisibilityToggle } from "@/features/auth/components/PasswordVisibilityToggle";
import { AUTH_COPY, AUTH_INPUT_CLASS_NAME, PASSWORD_RULES } from "@/features/auth/constants";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/utils";

type PasswordFieldProps = {
  label?: string;
  defaultValue: string;
  disabled: boolean;
  error: string | undefined;
};

export function PasswordField({
  label = AUTH_COPY.fields.passwordLabel,
  defaultValue,
  disabled,
  error,
}: PasswordFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="font-semibold">
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          name="password"
          type={isPasswordVisible ? "text" : "password"}
          required
          minLength={PASSWORD_RULES.minLength}
          maxLength={PASSWORD_RULES.maxLength}
          autoComplete="new-password"
          autoCapitalize="none"
          defaultValue={defaultValue}
          placeholder={AUTH_COPY.fields.passwordPlaceholder}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={hintId}
          className={cn(AUTH_INPUT_CLASS_NAME, "pr-11 lg:pr-10")}
        />
        <PasswordVisibilityToggle
          visible={isPasswordVisible}
          disabled={disabled}
          controls={id}
          onToggle={() => setIsPasswordVisible((visible) => !visible)}
        />
      </div>
      <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
        {AUTH_COPY.fields.passwordHint}
      </p>
    </div>
  );
}

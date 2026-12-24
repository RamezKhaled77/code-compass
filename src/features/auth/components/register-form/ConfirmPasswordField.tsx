"use client";

import { useId, useState } from "react";

import { PasswordVisibilityToggle } from "@/features/auth/components/PasswordVisibilityToggle";
import { AUTH_COPY, AUTH_INPUT_CLASS_NAME, PASSWORD_RULES } from "@/features/auth/constants";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/utils";

type ConfirmPasswordFieldProps = {
  label?: string;
  defaultValue: string;
  disabled: boolean;
  error: string | undefined;
};

export function ConfirmPasswordField({
  label = AUTH_COPY.fields.confirmPasswordLabel,
  defaultValue,
  disabled,
  error,
}: ConfirmPasswordFieldProps) {
  const id = useId();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="font-semibold">
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          name="confirmPassword"
          type={isPasswordVisible ? "text" : "password"}
          required
          minLength={PASSWORD_RULES.minLength}
          maxLength={PASSWORD_RULES.maxLength}
          autoComplete="new-password"
          autoCapitalize="none"
          defaultValue={defaultValue}
          placeholder={AUTH_COPY.fields.confirmPasswordPlaceholder}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          className={cn(AUTH_INPUT_CLASS_NAME, "pr-11 lg:pr-10")}
        />
        <PasswordVisibilityToggle
          visible={isPasswordVisible}
          disabled={disabled}
          controls={id}
          onToggle={() => setIsPasswordVisible((visible) => !visible)}
        />
      </div>
    </div>
  );
}

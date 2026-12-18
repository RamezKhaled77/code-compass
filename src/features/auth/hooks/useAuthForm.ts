"use client";

import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { z } from "zod";

import {
  AUTH_COPY,
  AUTH_FORM_FIELDS,
  AUTH_VALIDATION_MESSAGES,
  INITIAL_AUTH_FORM_STATE,
  PASSWORD_RULES,
  RECOVERY_CODE_RULES,
  RESERVED_USERNAMES,
  USERNAME_RULES,
} from "@/features/auth/constants";
import { getSafeNextPath } from "@/features/auth/utils";
import type {
  AuthFieldName,
  AuthFormMode,
  AuthFormState,
  AuthFormValues,
} from "@/features/auth/types";
import { ApiError } from "@/services/api";
import { authApi } from "@/services/auth";
import { useSession } from "@/shared/hooks/use-session";
import { dismissToast, showError, showSuccess } from "@/shared/lib/notifications";

const reservedUsernameSet = new Set<string>(RESERVED_USERNAMES);

const usernameSchema = z
  .string()
  .trim()
  .min(USERNAME_RULES.minLength, AUTH_VALIDATION_MESSAGES.usernameLength)
  .max(USERNAME_RULES.maxLength, AUTH_VALIDATION_MESSAGES.usernameLength)
  .regex(USERNAME_RULES.pattern, AUTH_VALIDATION_MESSAGES.usernameCharacters);

const registrationUsernameSchema = usernameSchema.refine(
  (username) => !reservedUsernameSet.has(username.toLowerCase()),
  AUTH_VALIDATION_MESSAGES.usernameReserved,
);

const passwordSchema = z
  .string()
  .min(PASSWORD_RULES.minLength, AUTH_VALIDATION_MESSAGES.passwordLength)
  .max(PASSWORD_RULES.maxLength, AUTH_VALIDATION_MESSAGES.passwordLength)
  .regex(PASSWORD_RULES.letterPattern, AUTH_VALIDATION_MESSAGES.passwordLetter)
  .regex(PASSWORD_RULES.digitPattern, AUTH_VALIDATION_MESSAGES.passwordDigit);

const loginPasswordSchema = z
  .string()
  .min(1, AUTH_VALIDATION_MESSAGES.passwordRequired)
  .max(PASSWORD_RULES.maxLength, AUTH_VALIDATION_MESSAGES.passwordTooLong);

const recoveryCodeSchema = z
  .string()
  .length(RECOVERY_CODE_RULES.length, AUTH_VALIDATION_MESSAGES.recoveryCodeLength)
  .regex(RECOVERY_CODE_RULES.pattern, AUTH_VALIDATION_MESSAGES.recoveryCodeCharacters);

const loginSchema = z.object({
  username: usernameSchema,
  password: loginPasswordSchema,
});

const registerSchema = z
  .object({
    username: registrationUsernameSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, AUTH_VALIDATION_MESSAGES.confirmRequired),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: AUTH_VALIDATION_MESSAGES.confirmMatch,
  });

const recoverSchema = z
  .object({
    username: usernameSchema,
    recoveryCode: recoveryCodeSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, AUTH_VALIDATION_MESSAGES.confirmRequired),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: AUTH_VALIDATION_MESSAGES.confirmMatch,
  });

function readFormValues(formData: FormData): AuthFormValues {
  return {
    username: String(formData.get("username") ?? ""),
    recoveryCode: String(formData.get("recoveryCode") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };
}

function normalizeRecoveryCode(value: string): string {
  return value.toUpperCase().replace(RECOVERY_CODE_RULES.nonAlphanumericPattern, "");
}

export function useAuthForm(mode: AuthFormMode) {
  const router = useRouter();
  const { refresh } = useSession();
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState<string | null>(null);
  const errorToastIdsRef = useRef<Array<string | number>>([]);
  const copy = AUTH_COPY[mode];
  const schema =
    mode === "register" ? registerSchema : mode === "recover" ? recoverSchema : loginSchema;

  const [state, formAction, isPending] = useActionState<AuthFormState, FormData>(
    async (_previousState, formData) => {
      for (const toastId of errorToastIdsRef.current) dismissToast(toastId);
      errorToastIdsRef.current = [];

      const values = readFormValues(formData);
      const normalizedRecoveryCode = normalizeRecoveryCode(values.recoveryCode);
      const result = schema.safeParse({ ...values, recoveryCode: normalizedRecoveryCode });

      if (!result.success) {
        const fieldErrors: Partial<Record<AuthFieldName, string>> = {};
        for (const issue of result.error.issues) {
          const field = issue.path[0];
          if (
            field === "username" ||
            field === "recoveryCode" ||
            field === "password" ||
            field === "confirmPassword"
          ) {
            fieldErrors[field] ??= issue.message;
          }
        }
        for (const field of AUTH_FORM_FIELDS[mode]) {
          const message = fieldErrors[field.name];
          if (message) {
            errorToastIdsRef.current.push(showError(`${field.label}: ${message}`));
          }
        }
        return { fieldErrors, values };
      }

      try {
        if (mode === "login") {
          await authApi.login(result.data.username, result.data.password);
        } else if (mode === "register") {
          const response = await authApi.register(result.data.username, result.data.password);
          setIssuedRecoveryCode(response.recovery_code);
        } else {
          await authApi.recover(result.data.username, normalizedRecoveryCode, result.data.password);
        }
        await refresh();
        showSuccess(copy.successToast);
        if (mode !== "register") router.push(getSafeNextPath());
        return { fieldErrors: {}, values };
      } catch (error) {
        const message = error instanceof ApiError ? error.message : copy.requestFailure;
        errorToastIdsRef.current.push(showError(message));
        return { fieldErrors: {}, values };
      }
    },
    INITIAL_AUTH_FORM_STATE,
  );

  return { state, formAction, isPending, recoveryCode: issuedRecoveryCode };
}

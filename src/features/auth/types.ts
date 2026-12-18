export type AuthFormMode = "login" | "register" | "recover";

export type AuthFieldName = "username" | "recoveryCode" | "password" | "confirmPassword";

export type AuthFormValues = {
  username: string;
  recoveryCode: string;
  password: string;
  confirmPassword: string;
};

export type AuthFormState = {
  fieldErrors: Partial<Record<AuthFieldName, string>>;
  values: AuthFormValues;
};

export type AuthFooterLink = {
  href: string;
  prompt: string;
  label: string;
};

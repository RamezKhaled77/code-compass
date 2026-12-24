import type { AuthFormState } from "@/features/auth/types";

export const USERNAME_RULES = {
  minLength: 3,
  maxLength: 20,
  pattern: /^[A-Za-z0-9_]+$/,
} as const;

export const PASSWORD_RULES = {
  minLength: 8,
  maxLength: 128,
  letterPattern: /[A-Za-z]/,
  digitPattern: /[0-9]/,
} as const;

export const RECOVERY_CODE_RULES = {
  alphabet: "ABCDEFGHJKLMNPQRSTUVWXYZ23456789",
  length: 16,
  pattern: /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/,
  nonAlphanumericPattern: /[^A-Z0-9]/g,
} as const;

// Kept in sync with backend/app/auth.py; the backend remains authoritative.
export const RESERVED_USERNAMES = [
  "admin",
  "administrator",
  "root",
  "system",
  "support",
  "api",
  "null",
  "undefined",
  "leaderboard",
  "login",
  "register",
  "me",
  "user",
] as const;

export const AUTH_VALIDATION_MESSAGES = {
  usernameLength: "Use 3–20 characters for your username.",
  usernameCharacters: "Use only letters, numbers, and underscores.",
  usernameReserved: "That username is reserved. Choose another one.",
  passwordRequired: "Enter your password.",
  passwordTooLong: "Use no more than 128 characters for your password.",
  passwordLength: "Use 8–128 characters for your password.",
  passwordLetter: "Include at least one letter in your password.",
  passwordDigit: "Include at least one number in your password.",
  confirmRequired: "Confirm your password.",
  confirmMatch: "The passwords do not match.",
  recoveryCodeLength: "Enter the 16-character recovery code.",
  recoveryCodeCharacters: "Use A–Z without I or O, and digits 2–9.",
} as const;

export const AUTH_ROUTES = {
  home: "/judge",
  login: "/login",
  register: "/register",
  forgotPassword: "/forgot-password",
} as const;

export const AUTH_INPUT_CLASS_NAME =
  "h-11 border-[1.5px] border-ink bg-paper px-3 shadow-none transition-[border-color,box-shadow,background-color] duration-200 ease-out aria-invalid:border-destructive focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none lg:h-9";

export const INITIAL_AUTH_FORM_STATE: AuthFormState = {
  fieldErrors: {},
  values: { username: "", recoveryCode: "", password: "", confirmPassword: "" },
};

export const AUTH_COPY = {
  fields: {
    usernameLabel: "Username",
    usernamePlaceholder: "your_username",
    usernameHint: "3–20 characters; letters, numbers, and underscores.",
    passwordLabel: "Password",
    newPasswordLabel: "New password",
    passwordPlaceholder: "Your password",
    showPasswordLabel: "Show password",
    hidePasswordLabel: "Hide password",
    passwordHint: "8–128 characters, with at least one letter and one number.",
    confirmPasswordLabel: "Confirm password",
    confirmNewPasswordLabel: "Confirm new password",
    confirmPasswordPlaceholder: "Repeat your password",
    recoveryCodeLabel: "Recovery code",
    recoveryCodePlaceholder: "XXXX-XXXX-XXXX-XXXX",
    recoveryCodeHint: "16 characters. Lowercase and missing dashes are accepted.",
  },
  shell: {
    visualTitle: "Judge the code. Trace the failure.",
    visualDescription: "One C++ workspace for verdicts and execution state.",
    environmentLabel: "g++ · gdb · C++17",
  },
  login: {
    title: "Sign in",
    subtitle: "Welcome back to your C++ judging workspace.",
    forgotPasswordLabel: "Forgot password?",
    submitLabel: "Sign in",
    pendingLabel: "Signing in…",
    successToast: "Signed in successfully",
    requestFailure: "Could not sign in. Check the backend connection and try again.",
    footer: {
      prompt: "New to CP Judge?",
      label: "Create an account",
      href: AUTH_ROUTES.register,
    },
  },
  register: {
    title: "Create your account",
    subtitle: "Your account will connect your submissions to a future leaderboard.",
    submitLabel: "Create account",
    pendingLabel: "Creating account…",
    successToast: "Account created successfully",
    requestFailure: "Could not create your account. Check the backend connection and try again.",
    footer: {
      prompt: "Already have an account?",
      label: "Sign in",
      href: AUTH_ROUTES.login,
    },
  },
  recover: {
    title: "Reset your password",
    subtitle: "Use your recovery code to choose a new password. No email needed.",
    submitLabel: "Reset password",
    pendingLabel: "Resetting password…",
    successToast: "Password updated — you're signed in",
    requestFailure: "Could not reset your password. Check the backend connection and try again.",
    footer: {
      prompt: "Remember your password?",
      label: "Back to sign in",
      href: AUTH_ROUTES.login,
    },
  },
  recovery: {
    title: "Save your recovery code",
    description:
      "This is the only time your code is shown. You'll need it to reset your password later; there's no email reset.",
    codeLabel: "Your recovery code",
    copyLabel: "Copy code",
    copiedLabel: "Copied",
    copyUnavailable: "Clipboard access is unavailable. Select and copy the code manually.",
    continueLabel: "I've saved my code",
    continuingLabel: "Continuing…",
  },
  signedIn: {
    title: "You already have a session",
    prefix: "Signed in as ",
    homeLabel: "Back to judge",
  },
  backendOverride: {
    title: "Use the same-origin connection to sign in",
    description:
      "Clear the backend URL override first. A direct connection makes the session cookie third-party.",
  },
} as const;

export const AUTH_FORM_FIELDS = {
  login: [
    { name: "username", label: AUTH_COPY.fields.usernameLabel },
    { name: "password", label: AUTH_COPY.fields.passwordLabel },
  ],
  register: [
    { name: "username", label: AUTH_COPY.fields.usernameLabel },
    { name: "password", label: AUTH_COPY.fields.passwordLabel },
    { name: "confirmPassword", label: AUTH_COPY.fields.confirmPasswordLabel },
  ],
  recover: [
    { name: "username", label: AUTH_COPY.fields.usernameLabel },
    { name: "recoveryCode", label: AUTH_COPY.fields.recoveryCodeLabel },
    { name: "password", label: AUTH_COPY.fields.newPasswordLabel },
    { name: "confirmPassword", label: AUTH_COPY.fields.confirmNewPasswordLabel },
  ],
} as const;

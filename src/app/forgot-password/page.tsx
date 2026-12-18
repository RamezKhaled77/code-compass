import type { Metadata } from "next";

import { ForgotPasswordContainer } from "@/features/auth";

export const metadata: Metadata = {
  title: "Reset your password — CP Judge",
  description: "Use your CP Judge recovery code to choose a new password. No email required.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordContainer />;
}

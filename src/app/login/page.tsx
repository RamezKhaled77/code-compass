import type { Metadata } from "next";

import { LoginContainer } from "@/features/auth";

export const metadata: Metadata = {
  title: "Sign in — CP Judge",
  description: "Sign in to your CP Judge account and return to the C++ judge and visual tracer.",
};

export default function LoginPage() {
  return <LoginContainer />;
}

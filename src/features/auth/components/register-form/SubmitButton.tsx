import { Loader2, UserPlus } from "lucide-react";

import { AUTH_COPY } from "@/features/auth/constants";
import { Button } from "@/shared/components/ui/button";

export function SubmitButton({ isPending }: { isPending: boolean }) {
  return (
    <Button
      type="submit"
      size="lg"
      disabled={isPending}
      className="mt-2 h-11 w-full border-[1.5px] border-ink px-5 font-semibold shadow-hard-sm transition-all hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-offset-2 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none lg:h-9"
    >
      {isPending ? (
        <Loader2 aria-hidden="true" className="animate-spin" />
      ) : (
        <UserPlus aria-hidden="true" />
      )}
      {isPending ? AUTH_COPY.register.pendingLabel : AUTH_COPY.register.submitLabel}
    </Button>
  );
}

import { MAX_FIELD_CHARS } from "@/features/problems/constants";
import { cn } from "@/shared/utils";

export function FieldCount({ length }: { length: number }) {
  if (length <= MAX_FIELD_CHARS - 200) return null;
  return (
    <span
      className={cn(
        "chip text-[9px]",
        length > MAX_FIELD_CHARS ? "bg-warn text-warn-foreground" : "bg-paper",
      )}
    >
      {length}/{MAX_FIELD_CHARS}
    </span>
  );
}

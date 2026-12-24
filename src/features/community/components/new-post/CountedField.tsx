import { useState } from "react";

import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/utils";

export function CountedField({
  name,
  label,
  limit,
  rows,
  initial = "",
  mono,
  required,
}: {
  name: string;
  label: string;
  limit: number;
  rows?: number;
  initial?: string;
  mono?: boolean;
  required?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const length = Array.from(value).length;
  const field = {
    name,
    value,
    required,
    className: cn(
      "transition-[border-color,box-shadow] duration-200 ease-out focus:border-ring motion-reduce:transition-none",
      mono && "font-mono",
    ),
    "aria-describedby": `${name}-count`,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const next = event.target.value;
      if (Array.from(next).length <= limit || next.length < value.length) setValue(next);
    },
  };

  return (
    <label className="grid gap-1.5 text-sm font-semibold">
      <span className="flex flex-wrap items-baseline justify-between gap-2">
        {label}
        <span
          id={field["aria-describedby"]}
          className="text-xs font-normal text-muted-foreground tabular-nums"
        >
          {length.toLocaleString()} / {limit.toLocaleString()}
        </span>
      </span>
      {rows ? <Textarea {...field} rows={rows} /> : <Input {...field} />}
    </label>
  );
}

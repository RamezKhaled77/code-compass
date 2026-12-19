import { BUILTIN_PROBLEMS } from "@/features/judge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

const NO_PROBLEM = "__none";

export function ProblemSelect({
  id,
  emptyLabel,
  chosen,
  value,
  onValueChange,
  disabled,
}: {
  id: string;
  emptyLabel: string;
  chosen?: { id: string; title: string } | undefined;
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <Select
      name="problem"
      defaultValue={chosen?.id ?? NO_PROBLEM}
      value={value === undefined ? undefined : value || NO_PROBLEM}
      onValueChange={(selected) => onValueChange?.(selected === NO_PROBLEM ? "" : selected)}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        className="min-w-0 border-ink bg-paper shadow-none transition-[border-color,box-shadow] duration-200 ease-out focus:border-ring motion-reduce:transition-none"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_PROBLEM}>{emptyLabel}</SelectItem>
        {chosen && !BUILTIN_PROBLEMS.some((problem) => problem.id === chosen.id) && (
          <SelectItem value={chosen.id}>{chosen.title}</SelectItem>
        )}
        {BUILTIN_PROBLEMS.map((problem) => (
          <SelectItem key={problem.id} value={problem.id}>
            {problem.title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

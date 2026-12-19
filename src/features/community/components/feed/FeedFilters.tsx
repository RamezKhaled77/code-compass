import { useId, useState, type FormEvent } from "react";

import { ProblemSelect } from "@/features/community/components/ProblemSelect";
import { initialFilters } from "@/features/community/components/feed/filters";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

export function FeedFilters({ onChange }: { onChange: (filters: typeof initialFilters) => void }) {
  const problemId = useId();
  const sortId = useId();
  const [problem, setProblem] = useState(initialFilters.problem);
  const [sort, setSort] = useState(initialFilters.sort);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    onChange({
      problem,
      tag: String(fields.get("tag") ?? "")
        .trim()
        .toLowerCase(),
      sort,
      unanswered: fields.has("unanswered"),
    });
  }

  return (
    <form
      onSubmit={apply}
      onReset={() => {
        setProblem(initialFilters.problem);
        setSort(initialFilters.sort);
        onChange(initialFilters);
      }}
      className="grid items-end gap-3 rounded-md border border-ink/20 bg-band p-3 sm:grid-cols-2 xl:flex xl:flex-wrap"
    >
      <div className="grid min-w-0 gap-1 text-xs font-semibold xl:w-48">
        <label htmlFor={problemId}>Problem</label>
        <ProblemSelect
          id={problemId}
          emptyLabel="All problems"
          value={problem}
          onValueChange={setProblem}
        />
      </div>
      <label className="grid gap-1 text-xs font-semibold xl:w-36">
        Tag
        <Input
          name="tag"
          placeholder="e.g. arrays"
          maxLength={24}
          pattern="[a-zA-Z0-9\-]+"
          className="bg-paper transition-[border-color,box-shadow] duration-200 ease-out focus:border-ring motion-reduce:transition-none"
        />
      </label>
      <div className="grid gap-1 text-xs font-semibold">
        <label htmlFor={sortId}>Sort</label>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger id={sortId} className="border-ink bg-paper shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="new">Newest</SelectItem>
            <SelectItem value="top">Top voted</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" name="unanswered" className="size-4 cursor-pointer accent-primary" />
        Unanswered
      </label>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" type="submit">
          Apply filters
        </Button>
        <Button size="sm" type="reset" variant="ghost">
          Clear
        </Button>
      </div>
    </form>
  );
}

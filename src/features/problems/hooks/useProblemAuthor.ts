"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  MAX_FIELD_CHARS,
  MAX_MEMORY_MB,
  MAX_TESTS,
  MAX_TIME_MS,
  MIN_MEMORY_MB,
  MIN_TIME_MS,
} from "@/features/problems/constants";
import { createEmptyProblem } from "@/features/problems/utils";
import {
  deleteCustomProblem,
  exportCustomProblems,
  importCustomProblems,
  loadCustomProblems,
  saveCustomProblem,
} from "@/shared/lib/custom-problems";
import type { Problem, TestCase } from "@/shared/types/cp";

/** Owns the localStorage-backed problem draft and its CRUD/import/export actions. */
export function useProblemAuthor() {
  const [list, setList] = useState<Problem[]>([]);
  const [draft, setDraft] = useState<Problem>(createEmptyProblem);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setList(loadCustomProblems());
  }, []);

  const patch = (next: Partial<Problem>) => {
    setDraft((previous) => ({ ...previous, ...next }));
    setDirty(true);
  };

  const patchTest = (index: number, next: Partial<TestCase>) => {
    setDraft((previous) => {
      const tests = [...(previous.tests ?? [])];
      tests[index] = { ...tests[index]!, ...next };
      return { ...previous, tests };
    });
    setDirty(true);
  };

  const addTest = () => {
    if ((draft.tests?.length ?? 0) >= MAX_TESTS) {
      toast.error(`At most ${MAX_TESTS} test cases per problem.`);
      return;
    }
    patch({ tests: [...(draft.tests ?? []), { input: "", expected: "" }] });
  };

  const removeTest = (index: number) =>
    patch({ tests: (draft.tests ?? []).filter((_, testIndex) => testIndex !== index) });

  const save = () => {
    if (!draft.title.trim()) {
      toast.error("Give the problem a title first");
      return;
    }
    const tests = (draft.tests ?? []).filter((test) => test.input !== "" || test.expected !== "");
    if (tests.length === 0) {
      toast.error("Add at least one test case");
      return;
    }
    if (tests.length > MAX_TESTS) {
      toast.error(`At most ${MAX_TESTS} test cases per problem (you have ${tests.length}).`);
      return;
    }
    const tooLong = tests.findIndex(
      (test) => test.input.length > MAX_FIELD_CHARS || test.expected.length > MAX_FIELD_CHARS,
    );
    if (tooLong !== -1) {
      toast.error(`Test #${tooLong + 1} exceeds the ${MAX_FIELD_CHARS}-character limit per field.`);
      return;
    }
    if (draft.time_limit_ms < MIN_TIME_MS || draft.time_limit_ms > MAX_TIME_MS) {
      toast.error(`Time limit must be between ${MIN_TIME_MS} and ${MAX_TIME_MS} ms.`);
      return;
    }
    if (draft.memory_mb < MIN_MEMORY_MB || draft.memory_mb > MAX_MEMORY_MB) {
      toast.error(`Memory limit must be between ${MIN_MEMORY_MB} and ${MAX_MEMORY_MB} MB.`);
      return;
    }
    setList(saveCustomProblem({ ...draft, title: draft.title.trim(), tests }));
    setDirty(false);
    toast.success(`Saved “${draft.title.trim()}”`);
  };

  const remove = (id: string) => {
    setList(deleteCustomProblem(id));
    if (draft.id === id) setDraft(createEmptyProblem());
    toast.message("Problem deleted");
  };

  const exportAll = () => {
    const blob = new Blob([exportCustomProblems()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cp-judge-problems.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importFile = (file: File) => {
    void file.text().then((text) => {
      try {
        const count = importCustomProblems(text);
        setList(loadCustomProblems());
        toast.success(`Imported ${count} problem${count === 1 ? "" : "s"}`);
      } catch (error) {
        toast.error((error as Error).message);
      }
    });
  };

  const selectProblem = (problem: Problem) => {
    setDraft(problem);
    setDirty(false);
  };

  const newProblem = () => {
    setDraft(createEmptyProblem());
    setDirty(false);
  };

  return {
    dirty,
    draft,
    list,
    addTest,
    exportAll,
    importFile,
    newProblem,
    patch,
    patchTest,
    remove,
    removeTest,
    save,
    selectProblem,
  };
}

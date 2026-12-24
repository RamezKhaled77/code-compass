import type { ComplexityEstimate } from "@/shared/lib/cpp-complexity";

export type Verdict = "AC" | "WA" | "TLE" | "RE" | "CE";

export interface TestCase {
  input: string;
  expected: string;
  hidden?: boolean;
}

export interface Problem {
  id: string;
  title: string;
  difficulty: string;
  statement: string;
  starter: string;
  time_limit_ms: number;
  memory_mb: number;
  tests?: TestCase[];
}

export interface TestResult {
  index: number;
  status: Verdict;
  hidden: boolean;
  input: string | null;
  expected: string | null;
  actual: string | null;
  stderr: string;
  exit_code: number;
  output_truncated?: boolean;
}

export interface SubmissionResponse {
  complexity?: ComplexityEstimate;
  verdict: Verdict;
  compiler_output: string;
  results: TestResult[];
}

export interface TraceLocal {
  name: string;
  type: string;
  value: string;
}

export interface TraceFrame {
  function: string;
  line: number | null;
}

export interface TraceArrayAccess {
  array: string;
  index: number;
  expr: string;
}

export interface TraceArray {
  name: string;
  type: string;
  values: (string | number)[];
  /** False for non-index-addressable containers (map/set/stack/queue). */
  indexable?: boolean;
  /** Parallel to values; present for maps so the UI can render key→value. */
  keys?: (string | number)[];
}

export interface TraceStep {
  step: number;
  line: number;
  function: string;
  locals: TraceLocal[];
  stack: TraceFrame[];
  arrays: TraceArray[];
  /** Which container slots this line reads/writes, e.g. a[i] → {array:"a", index:3, expr:"i"}. */
  array_accesses?: TraceArrayAccess[];
}

export interface TraceInsight {
  kind: string;
  confidence: "confirmed" | "possible";
  step: number;
  line: number | null;
  message: string;
  evidence: string;
}

export interface DiagnosticFinding {
  kind: string;
  line: number | null;
  message: string;
  explanation: string;
  detail?: Record<string, number | string>;
  excerpt: string;
}

export interface DiagnoseResponse {
  compiled: boolean;
  compiler_output: string;
  ran: boolean;
  timed_out: boolean;
  exit_code: number | null;
  finding: DiagnosticFinding | null;
}

export interface TraceResponse {
  complexity?: ComplexityEstimate;
  steps: TraceStep[];
  truncated: boolean;
  stdout: string;
  error?: string;
  verdict?: Verdict;
  compiler_output?: string;
  source?: string;
  insights?: TraceInsight[];
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  AC: "Accepted",
  WA: "Wrong Answer",
  TLE: "Time Limit Exceeded",
  RE: "Runtime Error",
  CE: "Compile Error",
};

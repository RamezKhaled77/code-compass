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

export interface TraceArray {
  name: string;
  type: string;
  values: (string | number)[];
}

export interface TraceStep {
  step: number;
  line: number;
  function: string;
  locals: TraceLocal[];
  stack: TraceFrame[];
  arrays: TraceArray[];
}

export interface TraceResponse {
  steps: TraceStep[];
  truncated: boolean;
  stdout: string;
  error?: string;
  verdict?: Verdict;
  compiler_output?: string;
  source?: string;
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  AC: "Accepted",
  WA: "Wrong Answer",
  TLE: "Time Limit Exceeded",
  RE: "Runtime Error",
  CE: "Compile Error",
};

export const DEBUG_INSIGHTS_COPY = {
  explainFailure: "Explain this failure",
  explainCustomInput: "Explain my input",
  hiddenFailure: "This failed on a hidden test. Try your own input below.",
  backendRequired: "Debug diagnosis and trace insights need the real backend.",
  diagnosing: "Running a sanitizer check on this input…",
  diagnosisUnavailable: "The diagnosis request could not be completed.",
  diagnosisCompileFailed: "The diagnostic build could not compile this code.",
  diagnosisTimedOut: "The diagnostic run exceeded its time limit. No finding was returned.",
  diagnosisUnknownFailure:
    "The program ended with an error, but the cause could not be identified.",
  diagnosisNotRun: "The diagnostic program did not run, so no finding is available.",
  noSanitizerFinding:
    "The program exited with status 0. No sanitizer error was detected on this input.",
  cleanDoesNotProveCorrect:
    "This does not mean the code is correct; it only means no sanitizer error was detected on this input.",
  sourceLine: (line: number) => `Line ${line} in the editor`,
  rawOutput: "Raw output",
  diagnosticOutput: "Diagnostic output",
  traceInsights: "Trace insights",
  detectedFromTrace: "Detected from the trace",
  possibleIssue: "Possible issue",
  jumpToStep: (step: number) => `Jump to step ${step}`,
  traceInsightsUnavailable: "Trace insights need the real backend.",
} as const;

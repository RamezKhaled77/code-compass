import type { Problem } from "@/shared/types/cp";

export const PLAYGROUND: Problem = {
  id: "playground",
  title: "✎ Custom playground",
  difficulty: "yours",
  statement:
    "Paste any C++ here. Provide your own stdin below (and optionally the expected output to check against), then Run or Visualize it.",
  starter: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    // your code here — reads from the custom input below
    int n;
    cin >> n;
    cout << n * 2 << "\\n";
    return 0;
}
`,
  time_limit_ms: 2000,
  memory_mb: 256,
  tests: [],
};

export const DRAFTS_KEY = "cpjudge.drafts";
export const TRACE_SESSION_KEY = "cpjudge.trace-session";
export const LEVELS = ["Easy", "Medium", "Hard"] as const;
export const DEFAULT_OPEN_LEVELS: Record<string, boolean> = {
  Easy: true,
  Medium: true,
  Hard: true,
};
export const BACKEND_SETUP_COMMANDS = `cd backend
docker build -t cpjudge-runner ./runner
pip install -r requirements.txt
uvicorn app.main:app --port 8000`;

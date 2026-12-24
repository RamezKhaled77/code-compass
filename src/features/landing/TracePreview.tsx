"use client";

import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { useState } from "react";

import styles from "./landing.module.css";

const values = [2, 5, 8, 12, 16, 23, 38];
const code = [
  "int lo = 0, hi = 6;",
  "while (lo <= hi) {",
  "  int mid = (lo + hi) / 2;",
  "  if (a[mid] == target)",
  "    return mid;",
  "  if (a[mid] < target)",
  "    lo = mid + 1;",
  "  else hi = mid - 1;",
  "}",
];
const frames = [
  { line: 3, lo: 0, hi: 6, mid: 3, message: "12 < 23. Search the right half." },
  { line: 7, lo: 4, hi: 6, mid: 3, message: "Move the lower bound to index 4." },
  { line: 3, lo: 4, hi: 6, mid: 5, message: "a[5] is 23. Check for a match." },
  { line: 5, lo: 4, hi: 6, mid: 5, message: "Found 23 at index 5. Return 5." },
];

export function TracePreview() {
  const [step, setStep] = useState(0);
  const frame = frames[step]!;
  const done = step === frames.length - 1;
  return (
    <div className={styles["preview"]} aria-label="Interactive binary search trace example">
      <div className={styles["windowBar"]}>
        <div className={styles["windowDots"]} aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <span>binary_search.cpp</span>
        <span className={styles["liveLabel"]}>Sample trace</span>
      </div>
      <div className={styles["previewBody"]}>
        <div className={styles["editor"]}>
          <div className={styles["previewLabel"]}>C++ / SOURCE</div>
          <div className={styles["codeLines"]}>
            {code.map((line, i) => (
              <div key={i} className={i + 1 === frame.line ? styles["activeLine"] : undefined}>
                <span className={styles["lineNumber"]}>{i + 1}</span>
                <code>{line}</code>
              </div>
            ))}
          </div>
        </div>
        <div className={styles["variables"]}>
          <div className={styles["previewLabel"]}>LOCAL VARIABLES</div>
          <dl>
            {Object.entries({ target: 23, lo: frame.lo, hi: frame.hi, mid: frame.mid }).map(
              ([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ),
            )}
          </dl>
          <div className={styles["previewLabel"]}>CALL STACK</div>
          <div className={styles["stackFrame"]}>binary_search()</div>
          <div className={styles["stackFrameMuted"]}>main()</div>
        </div>
      </div>
      <div className={styles["arrayPanel"]}>
        <div className={styles["arrayHeading"]}>
          <span className={styles["previewLabel"]}>ARRAY / a[7]</span>
          <span>target = 23</span>
        </div>
        <div className={styles["array"]}>
          {values.map((value, i) => (
            <div
              className={`${styles["arrayItem"]} ${i === frame.mid ? styles["currentValue"] : i < frame.lo || i > frame.hi ? styles["outsideValue"] : ""}`}
              key={i}
            >
              <span>{value}</span>
              <small>{i}</small>
            </div>
          ))}
        </div>
      </div>
      <div className={styles["previewFooter"]}>
        <div className={styles["stepText"]} aria-live="polite">
          <span className={done ? styles["found"] : styles["stepCount"]}>
            {done ? "MATCH FOUND" : `STEP ${step + 1} / ${frames.length}`}
          </span>
          <p>{frame.message}</p>
        </div>
        <div className={styles["controls"]}>
          <button aria-label="Reset sample trace" onClick={() => setStep(0)} disabled={step === 0}>
            <RotateCcw size={16} />
          </button>
          <button
            aria-label="Previous trace step"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
          >
            <ArrowLeft size={17} />
          </button>
          <button
            className={styles["nextStep"]}
            aria-label="Next trace step"
            onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))}
            disabled={done}
          >
            <ArrowRight size={19} />
          </button>
        </div>
      </div>
    </div>
  );
}

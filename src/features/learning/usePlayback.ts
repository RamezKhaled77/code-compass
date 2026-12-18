"use client";

import { useEffect, useState } from "react";

export function usePlayback(length: number) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const last = Math.max(0, length - 1);
  useEffect(() => {
    if (!playing || index >= last) return;
    const timer = window.setTimeout(() => {
      setIndex(index + 1);
      if (index + 1 >= last) setPlaying(false);
    }, 850 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, index, last, speed]);
  function seek(next: number) {
    setPlaying(false);
    setIndex(Math.max(0, Math.min(last, next)));
  }
  function reset() {
    setPlaying(false);
    setIndex(0);
  }
  function toggle() {
    if (index >= last) {
      setIndex(0);
      setPlaying(last > 0);
    } else setPlaying(!playing);
  }
  return { index: Math.min(index, last), last, playing, speed, setSpeed, seek, reset, toggle };
}


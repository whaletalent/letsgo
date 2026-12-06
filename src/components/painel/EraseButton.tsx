"use client";

import { useEffect, useRef, useState } from "react";
import { resetPanel } from "@/lib/panel-client";

const CONFIRM_MS = 5000;

// Two clicks within 5 s: the first arms the button, the second erases.
export function EraseButton() {
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function click() {
    clearTimeout(timer.current);
    if (!armed) {
      setArmed(true);
      timer.current = setTimeout(() => setArmed(false), CONFIRM_MS);
      return;
    }
    setArmed(false);
    resetPanel();
  }

  return (
    <button
      type="button"
      onClick={click}
      className={`btn h-11 rounded-xl border-0 text-sm font-semibold ${
        armed ? "bg-[#B5452B] text-white" : "bg-white text-ink"
      }`}
    >
      {armed ? "Clique de novo para apagar" : "Apagar meus dados"}
    </button>
  );
}

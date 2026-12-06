"use client";

import { useEffect, useRef, useState } from "react";

export function CopyFeed({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const textRef = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard access: select the address so it can be copied by hand.
      const node = textRef.current;
      if (!node) return;
      const range = document.createRange();
      range.selectNodeContents(node);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <code
        ref={textRef}
        className="mono rounded-full bg-white px-5 py-3 text-sm break-all"
      >
        {url}
      </code>
      <button
        type="button"
        onClick={copy}
        aria-live="polite"
        className="btn h-11 rounded-full bg-ink px-5 text-sm font-semibold text-paper"
      >
        {copied ? "Link copiado" : "Copiar link"}
      </button>
    </div>
  );
}

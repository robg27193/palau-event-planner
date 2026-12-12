"use client";

import { useEffect, useState } from "react";

// A delete button that asks "are you sure?" on the page itself: the first click
// arms it, a second click within a few seconds does the action. (Browser pop-up
// confirms are blocked in some browsers, so we don't rely on them.)
export default function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  className = "icon-button",
  ariaLabel,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  className?: string;
  ariaLabel?: string;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  // Un-arm after a few seconds so a stray later click doesn't delete anything.
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  async function click() {
    if (!armed) {
      setArmed(true);
      return;
    }
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      setArmed(false);
    }
  }

  return (
    <button
      type="button"
      className={armed ? `${className} armed` : className}
      onClick={click}
      disabled={busy}
      aria-label={armed ? confirmLabel : ariaLabel ?? label}
    >
      {busy ? "Removing…" : armed ? confirmLabel : label}
    </button>
  );
}

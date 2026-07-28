"use client";

import { useState } from "react";

export interface SampleMessage {
  id: string;
  text: string;
}

/**
 * DEMO_MODE-only rehearsal affordance (user-confirmed): one-tap fill of any
 * seed message. Absent entirely for real users — §7 minimal-choices law.
 */
export function SamplePicker({
  samples,
  onPick,
}: {
  samples: SampleMessage[];
  onPick: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="text-base" data-a11y-exempt>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-md bg-amber-100 px-2 py-1 font-mono text-xs text-amber-900"
      >
        Rehearsal: fill a sample {open ? "▴" : "▾"}
      </button>
      {open ? (
        <ul className="mt-1 max-h-40 overflow-y-auto rounded-md border border-amber-200 bg-white text-sm shadow">
          {samples.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="w-full px-2 py-1 text-left hover:bg-amber-50"
                onClick={() => {
                  onPick(s.text);
                  setOpen(false);
                }}
              >
                {s.id}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

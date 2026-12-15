"use client";

import { useId } from "react";
import { SIZES, type Aspect } from "@/lib/models";
import { ASPECT_LABEL } from "./labels";

/** Each shape is drawn, so nobody needs to know what 9:16 means. */
export function AspectPicker({ value, options, onChange }: { value: Aspect; options: Aspect[]; onChange: (a: Aspect) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Shape</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {options.map((a) => {
          const [w, h] = SIZES[a];
          const scale = 26 / Math.max(w, h);
          return (
            <label key={a} className="flex min-h-[72px] cursor-pointer flex-col items-center justify-end gap-1.5 rounded-[14px] border border-line pb-2 text-[12px] font-medium text-soft transition-colors hover:border-field has-checked:border-accent has-checked:bg-accent-wash has-checked:text-accent-deep has-focus-visible:outline-2 has-focus-visible:outline-accent">
              <input type="radio" name={name} value={a} checked={a === value} onChange={() => onChange(a)} className="sr-only" />
              <span className="grid h-7 place-items-center" aria-hidden="true"><span className="rounded-[4px] border-2 border-current" style={{ width: w * scale, height: h * scale }} /></span>
              {ASPECT_LABEL[a]}<span className="sr-only">, {a}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

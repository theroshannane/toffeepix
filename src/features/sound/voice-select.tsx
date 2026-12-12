import { Field } from "@/components/ui";
import { VOICES } from "@/lib/sound";

const option = (v: (typeof VOICES)[number]) => <option key={v.id} value={v.id}>{v.id}, {v.sounds}</option>;

export function VoiceSelect({ label, value, onChange, none }: { label: string; value: string; onChange: (id: string) => void; none?: string }) {
  return (
    <Field label={label}>{(ids) => (
      <select {...ids} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {none && <option value="">{none}</option>}
        <optgroup label="Women">{VOICES.filter((v) => v.person === "woman").map(option)}</optgroup>
        <optgroup label="Men">{VOICES.filter((v) => v.person === "man").map(option)}</optgroup>
      </select>
    )}</Field>
  );
}

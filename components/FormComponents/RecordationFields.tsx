import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import type { DraftRecordation } from "./MultiRecordationField";

const INPUT_CLASS = "bg-white/5 border-purple-300/30 text-white h-9";
const LABEL_CLASS = "form-field-label font-semibold mb-1 text-sm";

const TEXT_FIELDS: { key: "book" | "volume" | "page"; label: string }[] = [
  { key: "book", label: "Book" },
  { key: "volume", label: "Volume" },
  { key: "page", label: "Page" },
];

interface RecordationFieldsProps {
  value: DraftRecordation;
  onChange: (patch: Partial<DraftRecordation>) => void;
  /** Keeps label/input ids unique when two copies are on screen (page and modal). */
  idPrefix: string;
}

/** Book, Volume and Page on one row, then Instrument/Document ID and Recording Date. */
export const RecordationFields = ({ value, onChange, idPrefix }: RecordationFieldsProps) => (
  <div className="grid grid-cols-6 gap-x-3 gap-y-3">
    {TEXT_FIELDS.map(({ key, label }) => (
      <div key={key} className="col-span-2">
        <Label htmlFor={`${idPrefix}-${key}`} className={LABEL_CLASS}>
          {label}
        </Label>
        <Input
          id={`${idPrefix}-${key}`}
          value={value[key] ?? ""}
          onChange={(event) => onChange({ [key]: event.target.value })}
          className={INPUT_CLASS}
        />
      </div>
    ))}
    <div className="col-span-3">
      <Label htmlFor={`${idPrefix}-instrument`} className={LABEL_CLASS}>
        Instrument/Document ID
      </Label>
      <Input
        id={`${idPrefix}-instrument`}
        value={value.instrumentId ?? ""}
        onChange={(event) => onChange({ instrumentId: event.target.value })}
        className={INPUT_CLASS}
      />
    </div>
    <div className="col-span-3">
      <Label htmlFor={`${idPrefix}-date`} className={LABEL_CLASS}>
        Recording Date
      </Label>
      <DatePicker
        id={`${idPrefix}-date`}
        value={value.recordingDate ?? ""}
        onChange={(recordingDate) => onChange({ recordingDate })}
        className={INPUT_CLASS}
      />
    </div>
  </div>
);

export default RecordationFields;

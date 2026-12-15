import { useState } from "react";
import { useAtomValue } from "jotai";
import { Pencil, Trash2 } from "lucide-react";
import { themeAtom } from "@/atoms/NavigationAtom";
import { RecordationModal } from "../modals/RecordationModal";
import { AddRowButton } from "./AddRowButton";
import { FORM_SECTION_HEADING_CLASS } from "./Form";
import {
  buildCommittedRecordation,
  hasRecordationDraftContent,
  type DraftRecordation,
  type RecordationEntry,
} from "./MultiRecordationField";
import { RecordationFields } from "./RecordationFields";

const toDraft = (entry: RecordationEntry): DraftRecordation => ({
  book: entry.book,
  volume: entry.volume,
  page: entry.page,
  instrumentId: entry.instrumentId,
  recordingDate: entry.recordingDate,
});

/** "2021-03-04" → "03/04/2021", split by hand so no timezone can shift the day. */
const displayDate = (iso: string) => {
  const [year, month, day] = iso.split("-");
  return year && month && day ? `${month}/${day}/${year}` : iso;
};

const summarize = (entry: RecordationEntry) =>
  [
    entry.book && `Book ${entry.book}`,
    entry.volume && `Vol. ${entry.volume}`,
    entry.page && `Page ${entry.page}`,
    entry.instrumentId && `Instr. ${entry.instrumentId}`,
    entry.recordingDate && `Recorded ${displayDate(entry.recordingDate)}`,
  ]
    .filter(Boolean)
    .join(" · ");

interface DeedRecordationFieldProps {
  value: RecordationEntry[];
  onChange: (entries: RecordationEntry[]) => void;
}

/** The deed's first recordation edited in place, with any others listed below and added or
 * edited in a modal. State and County are left for the page to stamp from the deed at save. */
export const DeedRecordationField = ({ value, onChange }: DeedRecordationFieldProps) => {
  const isLight = useAtomValue(themeAtom) === "light";
  // null: closed; "new": adding; otherwise the id of the entry being edited.
  const [modalTarget, setModalTarget] = useState<string | null>(null);

  const [first, ...others] = value;
  const firstDraft = first ? toDraft(first) : {};

  const updateFirst = (patch: Partial<DraftRecordation>) => {
    if (first) onChange([{ ...first, ...patch }, ...others]);
    else onChange([buildCommittedRecordation(patch, "", "")]);
  };

  const editing = modalTarget && modalTarget !== "new" ? value.find((entry) => entry.id === modalTarget) : undefined;

  const saveFromModal = (draft: DraftRecordation) => {
    if (editing) {
      onChange(value.map((entry) => (entry.id === editing.id ? { ...entry, ...draft } : entry)));
    } else {
      onChange([...value, buildCommittedRecordation(draft, first?.state ?? "", first?.county ?? "")]);
    }
    setModalTarget(null);
  };

  const iconButton = (danger: boolean) =>
    `flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
      danger
        ? isLight
          ? "text-red-600 hover:bg-red-50 hover:text-red-800"
          : "text-red-400 hover:bg-red-500/20 hover:text-red-200"
        : isLight
          ? "text-purple-700 hover:bg-purple-50 hover:text-purple-900"
          : "text-purple-300 hover:bg-purple-500/20 hover:text-purple-100"
    }`;

  return (
    <div className="space-y-3">
      <h3 className={FORM_SECTION_HEADING_CLASS}>Recordation</h3>

      <RecordationFields value={firstDraft} onChange={updateFirst} idPrefix="deed-recordation" />

      {others.length > 0 && (
        <div className="space-y-2">
          <p className="form-field-label text-sm font-semibold">Other recordations</p>
          <ul className="space-y-1.5">
            {others.map((entry, index) => (
              <li
                key={entry.id}
                className={`flex items-center gap-2 rounded-md border px-3 py-1.5 ${
                  isLight ? "border-purple-300 bg-white" : "border-purple-400/40 bg-white/5"
                }`}
              >
                <span className={`text-xs font-semibold ${isLight ? "text-purple-700" : "text-purple-300"}`}>
                  #{index + 2}
                </span>
                <span className={`flex-1 truncate text-sm ${isLight ? "text-gray-900" : "text-white"}`}>
                  {summarize(entry) || "Blank recordation"}
                </span>
                <button
                  type="button"
                  onClick={() => setModalTarget(entry.id)}
                  aria-label={`Edit recordation ${index + 2}`}
                  title="Edit"
                  className={iconButton(false)}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange(value.filter((other) => other.id !== entry.id))}
                  aria-label={`Remove recordation ${index + 2}`}
                  title="Remove"
                  className={iconButton(true)}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {hasRecordationDraftContent(firstDraft) && (
        <AddRowButton label="Add another recordation" onClick={() => setModalTarget("new")} />
      )}

      {modalTarget && (
        <RecordationModal
          initial={editing ? toDraft(editing) : undefined}
          onSave={saveFromModal}
          onClose={() => setModalTarget(null)}
        />
      )}
    </div>
  );
};

export default DeedRecordationField;

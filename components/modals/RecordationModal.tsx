import { useState } from "react";
import { useAtomValue } from "jotai";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { themeAtom } from "@/atoms/NavigationAtom";
import { hasRecordationDraftContent, type DraftRecordation } from "../FormComponents/MultiRecordationField";
import { RecordationFields } from "../FormComponents/RecordationFields";
import { Modal, ModalHeader } from "./Modal";

interface RecordationModalProps {
  /** The recordation being edited, or omitted to add a new one. */
  initial?: DraftRecordation;
  onSave: (draft: DraftRecordation) => void;
  onClose: () => void;
}

/** Adds or edits one of a deed's extra recordations; the first one is edited on the page. */
export const RecordationModal = ({ initial, onSave, onClose }: RecordationModalProps) => {
  const isLight = useAtomValue(themeAtom) === "light";
  const [draft, setDraft] = useState<DraftRecordation>(initial ?? {});
  const isEdit = Boolean(initial);
  const canSave = hasRecordationDraftContent(draft);

  return (
    <Modal onClose={onClose} maxWidthClassName="max-w-xl" portal isLight={isLight}>
      <ModalHeader
        title={isEdit ? "Edit Recordation" : "Add Recordation"}
        icon={<BookOpen className={`w-5 h-5 ${isLight ? "text-purple-600" : "text-purple-300"}`} />}
        onClose={onClose}
        isLight={isLight}
      />
      <div className="p-6 flex flex-col gap-5">
        <RecordationFields
          value={draft}
          onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
          idPrefix="recordation-modal"
        />
        <p className="form-help-text text-xs">
          State and County come from the deed. The recordation is saved when you save the deed.
        </p>
        <div className="flex gap-3 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className={`cursor-pointer ${
              isLight
                ? "border-purple-300 text-purple-700 hover:bg-purple-50"
                : "bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white"
            }`}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => onSave(draft)}
            disabled={!canSave}
            className="bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
          >
            {isEdit ? "Save Recordation" : "Add Recordation"}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default RecordationModal;

import { useState } from "react";
import { useAtomValue } from "jotai";
import { Pencil } from "lucide-react";
import { themeAtom } from "@/atoms/NavigationAtom";
import { TractOption } from "@/hooks/useTracts";
import { useStateCountyReference } from "@/hooks/useStateCountyReference";
import { formatCountyWithCode, formatStateWithCode } from "@/lib/stateCounty";
import { AddRowButton } from "./AddRowButton";
import { FORM_SECTION_HEADING_CLASS } from "./Form";
import { TRACT_TYPE_LABELS, legalFieldValue, visibleLegalFieldsFor } from "./legalDescriptionFields";
import { TractCardHeader, tractCardClass, tractCardIconButtonClass } from "./TractCardHeader";
import type { TractLinkEntry } from "./TractPickerField";

const labelCls = "block text-xs font-medium form-field-label mb-1";

const acresText = (acres: number | null) => (acres === null || acres === undefined ? "—" : String(acres));

interface LegalDescriptionsSummaryProps {
  entries: TractLinkEntry[];
  availableTracts: TractOption[];
  /** Opens the Legal Descriptions tab's "New Legal Description" card. */
  onAdd: () => void;
  /** Opens that tract's edit card on the Legal Descriptions tab. */
  onEdit: (tractId: number) => void;
}

/** Read-only view of a deed's legal descriptions for the Deed Details tab. Adding and editing
 * happen on the Legal Descriptions tab, which the buttons here switch to. */
export const LegalDescriptionsSummary = ({
  entries,
  availableTracts,
  onAdd,
  onEdit,
}: LegalDescriptionsSummaryProps) => {
  const isLight = useAtomValue(themeAtom) === "light";
  const { data: stateCountyReference = [] } = useStateCountyReference();
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const tractsById = new Map(availableTracts.map((tract) => [Number(tract.id), tract]));
  const textCls = isLight ? "text-gray-800" : "text-white";

  const toggle = (tractId: number) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tractId)) next.delete(tractId);
      else next.add(tractId);
      return next;
    });

  const cell = (label: string, value: string, wide = false) => (
    <div key={label} className={wide ? "col-span-6" : ""}>
      <label className={labelCls}>{label}</label>
      <p className={`text-sm ${wide ? "whitespace-pre-wrap" : "truncate"} ${textCls}`} title={wide ? undefined : value}>
        {value}
      </p>
    </div>
  );

  return (
    <div className="space-y-3">
      <h3 className={FORM_SECTION_HEADING_CLASS}>
        Legal Descriptions{entries.length > 0 ? ` (${entries.length})` : ""}
      </h3>
      <p className="form-help-text text-xs">
        Each legal description covered by this deed. Use the pencil, or the Legal Descriptions tab, to change one.
      </p>

      {entries.length === 0 ? (
        <p
          className={`rounded-xl border border-dashed px-4 py-6 text-center text-sm ${
            isLight ? "border-purple-300 text-purple-700" : "border-purple-400/40 text-purple-300/70"
          }`}
        >
          No legal descriptions yet.
        </p>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => {
            const tract = tractsById.get(Number(entry.tractId));
            const expanded = expandedIds.has(entry.tractId);
            const typeLabel = tract ? TRACT_TYPE_LABELS[tract.tractType ?? ""] || tract.tractType || undefined : undefined;
            return (
              <div key={entry.tractId} className={tractCardClass(isLight)}>
                <TractCardHeader
                  tractId={entry.tractId}
                  tract={tract}
                  fallbackName={entry.tractName}
                  expanded={expanded}
                  onToggle={() => toggle(entry.tractId)}
                  isLight={isLight}
                  badge={typeLabel}
                  actions={
                    <button
                      type="button"
                      disabled={!tract}
                      onClick={(event) => {
                        event.stopPropagation();
                        onEdit(entry.tractId);
                      }}
                      aria-label={`Edit Tract #${entry.tractId}`}
                      title={tract ? "Edit on the Legal Descriptions tab" : undefined}
                      className={`${tractCardIconButtonClass(isLight)} ${
                        tract ? "cursor-pointer" : "cursor-not-allowed opacity-40"
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" strokeWidth={2.5} />
                    </button>
                  }
                />
                {expanded && (
                  <div className="mx-6 mb-4 border-t border-purple-300/10 pt-3">
                    {!tract ? (
                      <p className="text-xs text-purple-300/50">Tract details unavailable.</p>
                    ) : (
                      <div className="grid grid-cols-6 gap-3">
                        {cell("Legal Description Type", typeLabel || "—")}
                        {cell("State", formatStateWithCode(stateCountyReference, tract.stateCode))}
                        {cell("County", formatCountyWithCode(stateCountyReference, tract.stateCode, tract.countyName))}
                        {cell("Gross Acres", acresText(entry.grossAcres))}
                        {cell("Net Acres", acresText(entry.netAcres))}
                        {visibleLegalFieldsFor(tract.tractType).map((field) =>
                          cell(field.label, legalFieldValue(tract, field.id) || "—", field.type === "textarea"),
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AddRowButton label="Add legal description" onClick={onAdd} />
    </div>
  );
};

export default LegalDescriptionsSummary;

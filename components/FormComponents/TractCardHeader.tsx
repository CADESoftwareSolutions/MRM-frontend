import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { TractOption, tractDisplayLabel } from "@/hooks/useTracts";
import { keyLegalValues } from "./legalDescriptionFields";

export const tractCardClass = (isLight: boolean) =>
  `rounded-xl border ${isLight ? "border-purple-300 bg-white" : "border-purple-400/40 bg-white/5"}`;

export const tractCardIconButtonClass = (isLight: boolean) =>
  `p-1.5 rounded-md transition-colors ${
    isLight
      ? "text-purple-600 hover:text-purple-800 hover:bg-purple-100"
      : "text-purple-300 hover:text-purple-100 hover:bg-purple-500/20"
  }`;

interface TractCardHeaderProps {
  tractId: number;
  /** The full tract, when it's in the loaded tract list. */
  tract?: TractOption;
  /** Shown when the full tract isn't loaded yet. */
  fallbackName?: string;
  expanded: boolean;
  onToggle: () => void;
  isLight: boolean;
  /** A small chip after the key values, e.g. the legal description type. */
  badge?: string;
  /** Icon buttons on the right. Each must stop its own click from bubbling, since the row toggles. */
  actions: ReactNode;
}

/** The clickable header row of a linked legal description card: Tract #, its key legal values,
 * then the card's action buttons. Shared by the Legal Descriptions tab (TractPickerField) and the
 * read-only summary on a deed's Deed Details tab. */
export const TractCardHeader = ({
  tractId,
  tract,
  fallbackName,
  expanded,
  onToggle,
  isLight,
  badge,
  actions,
}: TractCardHeaderProps) => {
  const keyValues = tract ? keyLegalValues(tract) : [];
  const tractNumber = `Tract #${tractId}`;
  const tractName = tract ? tract.tractLabel || tract.tractNo : null;
  const name = tract ? tractDisplayLabel(tract) : fallbackName || tractNumber;
  const dividerCls = `h-6 w-px shrink-0 ${isLight ? "bg-purple-300" : "bg-purple-300/40"}`;

  return (
    // The whole row toggles. The chevron button is its keyboard/screen-reader handle and has no
    // onClick of its own: its clicks (Enter/Space included) bubble up to this one.
    <div
      onClick={onToggle}
      className={`flex cursor-pointer select-none items-center gap-3 py-2.5 pl-3 pr-3 transition-colors ${
        expanded ? "rounded-t-xl" : "rounded-xl"
      } ${
        isLight
          ? "bg-gradient-to-r from-purple-100 to-purple-50/40 hover:bg-purple-100/60"
          : "bg-gradient-to-r from-violet-500/20 to-white/[0.03] hover:bg-white/5"
      }`}
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={`${name} details`}
        className="shrink-0 rounded p-0.5 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-purple-400/60"
      >
        <ChevronRight
          className={`w-4 h-4 text-purple-300 transition-transform ${expanded ? "rotate-90" : ""}`}
        />
      </button>
      {/* Each value's divider sits in the gap to its left, so the one starting a wrapped line
          falls outside this box and overflow-hidden clips it. */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-9 gap-y-1 overflow-hidden">
        <span title={name} className="flex min-w-0 max-w-full items-baseline gap-2">
          <span className="shrink-0 text-sm font-semibold text-purple-200">{tractNumber}</span>
          {tractName && <span className="truncate text-sm text-white/80">{tractName}</span>}
        </span>
        {keyValues.map(({ id, label, value }) => (
          <span key={id} className="relative flex min-w-0 max-w-full items-baseline gap-1.5">
            <span className={`absolute -left-4.5 top-1/2 -translate-y-1/2 ${dividerCls}`} />
            <span className="shrink-0 text-xs uppercase tracking-wide text-purple-300/70">{label}</span>
            <span title={value} className="truncate text-lg font-semibold text-white">
              {value}
            </span>
          </span>
        ))}
      </div>
      {badge && (
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${
            isLight ? "bg-purple-100 text-purple-800" : "bg-white/10 text-purple-100"
          }`}
        >
          {badge}
        </span>
      )}
      <div className="flex shrink-0 items-center gap-1.5">
        <span className={`mr-1 ${dividerCls}`} />
        {actions}
      </div>
    </div>
  );
};

export default TractCardHeader;

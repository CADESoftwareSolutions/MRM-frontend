import * as React from "react";
import { File, FileImage, FileSpreadsheet, FileText, type LucideIcon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RECORD_TYPES, kindsForRecordType, documentKindLabel } from "@/config/documentKinds";
import { cn } from "@/lib/utils";
import { Z_INDEX } from "@/lib/zIndex";
import type { RecordType } from "@/types/documents";

export type FileTypeGroup = "pdf" | "image" | "word" | "spreadsheet" | "other";

const EXTENSION_GROUPS: Record<string, FileTypeGroup> = {
  pdf: "pdf",
  jpg: "image",
  jpeg: "image",
  png: "image",
  tif: "image",
  tiff: "image",
  doc: "word",
  docx: "word",
  csv: "spreadsheet",
  xls: "spreadsheet",
  xlsx: "spreadsheet",
};

export const fileTypeOf = (contentType: string | null, filename: string): FileTypeGroup => {
  const type = (contentType ?? "").toLowerCase();
  if (type === "application/pdf") return "pdf";
  if (type.startsWith("image/")) return "image";
  if (type.includes("word")) return "word";
  if (type.includes("sheet") || type.includes("excel") || type === "text/csv") return "spreadsheet";
  const extension = filename.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_GROUPS[extension] ?? "other";
};

export const FILE_TYPE_INFO: Record<FileTypeGroup, { label: string; icon: LucideIcon; dark: string; light: string }> = {
  pdf: { label: "PDF", icon: FileText, dark: "text-red-300", light: "text-red-600" },
  image: { label: "Image", icon: FileImage, dark: "text-emerald-300", light: "text-emerald-600" },
  word: { label: "Word", icon: FileText, dark: "text-sky-300", light: "text-sky-600" },
  spreadsheet: { label: "Spreadsheet", icon: FileSpreadsheet, dark: "text-lime-300", light: "text-lime-700" },
  other: { label: "File", icon: File, dark: "text-purple-300", light: "text-purple-600" },
};

/** "PDF", "Word", or the extension for anything less common. */
export const fileTypeLabel = (contentType: string | null, filename: string) => {
  const group = fileTypeOf(contentType, filename);
  if (group === "image" || group === "spreadsheet") {
    return filename.split(".").pop()?.toUpperCase() || FILE_TYPE_INFO[group].label;
  }
  return FILE_TYPE_INFO[group].label;
};

/** PDFs and PNG/JPEG images can be shown in the page (the backend's INLINE_CONTENT_TYPES). */
export const canPreview = (contentType: string | null) =>
  contentType === "application/pdf" || contentType === "image/png" || contentType === "image/jpeg";

export const FileTypeIcon = ({
  contentType,
  filename,
  isLight,
  className,
}: {
  contentType: string | null;
  filename: string;
  isLight: boolean;
  className?: string;
}) => {
  const info = FILE_TYPE_INFO[fileTypeOf(contentType, filename)];
  const Icon = info.icon;
  return <Icon aria-hidden className={cn("shrink-0", isLight ? info.light : info.dark, className)} />;
};

export type DocumentCategory = RecordType | "check" | "unlinked";

const CATEGORY_COLORS: Record<DocumentCategory, { dark: string; light: string }> = {
  lease: { dark: "bg-violet-500/20 text-violet-200 border-violet-400/30", light: "bg-violet-100 text-violet-800 border-violet-300" },
  title_document: { dark: "bg-amber-500/15 text-amber-200 border-amber-400/30", light: "bg-amber-100 text-amber-800 border-amber-300" },
  well: { dark: "bg-sky-500/15 text-sky-200 border-sky-400/30", light: "bg-sky-100 text-sky-800 border-sky-300" },
  party: { dark: "bg-emerald-500/15 text-emerald-200 border-emerald-400/30", light: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  check: { dark: "bg-lime-500/15 text-lime-200 border-lime-400/30", light: "bg-lime-100 text-lime-800 border-lime-300" },
  unlinked: { dark: "bg-white/5 text-white/60 border-white/15", light: "bg-gray-100 text-gray-600 border-gray-300" },
};

const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  lease: RECORD_TYPES.lease.label,
  title_document: RECORD_TYPES.title_document.label,
  well: RECORD_TYPES.well.label,
  party: RECORD_TYPES.party.label,
  check: "Check",
  unlinked: "Unlinked",
};

/** Small colored tag naming what a document belongs to: Lease, Deed, Well, Contact, Check or Unlinked. */
export const CategoryTag = ({
  category,
  isLight,
  className,
}: {
  category: DocumentCategory;
  isLight: boolean;
  className?: string;
}) => (
  <span
    className={cn(
      "inline-flex shrink-0 items-center rounded-[5px] border px-1.5 text-[11px] font-semibold uppercase leading-[18px] tracking-wide",
      isLight ? CATEGORY_COLORS[category].light : CATEGORY_COLORS[category].dark,
      className,
    )}
  >
    {CATEGORY_LABELS[category]}
  </span>
);

const NO_KIND = "__none__";

interface KindSelectProps {
  recordType: RecordType;
  value: string | null;
  onChange: (value: string | null) => void;
  isLight: boolean;
  disabled?: boolean;
  /** Text for the empty choice. */
  noneLabel?: string;
  className?: string;
  "aria-label": string;
}

/** Picks a document kind from the kinds offered for this record type. A saved kind that's no longer listed stays selectable. */
export const KindSelect = ({
  recordType,
  value,
  onChange,
  isLight,
  disabled,
  noneLabel = "No kind",
  className,
  "aria-label": ariaLabel,
}: KindSelectProps) => {
  const options = kindsForRecordType(recordType).map((kind) => ({ value: kind.value, label: kind.label }));
  if (value && !options.some((option) => option.value === value)) {
    options.unshift({ value, label: documentKindLabel(value) });
  }
  return (
    <Select
      value={value || NO_KIND}
      onValueChange={(next) => onChange(next === NO_KIND ? null : next)}
      disabled={disabled}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className={cn(
          "h-9 cursor-pointer",
          isLight ? "bg-white border-purple-200 text-gray-800" : "bg-white/5 border-purple-300/30 text-white",
          !value && (isLight ? "text-gray-500" : "text-white/60"),
          className,
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        // Portals to <body>, so it needs its own layer to stay above the app bar, the panel and modals.
        style={{ zIndex: Z_INDEX.modalDropdown }}
        className={cn("max-h-[320px] overflow-y-auto", isLight ? "bg-white border-purple-200" : "bg-[#1a1a2e] border-purple-300/30")}
        position="popper"
        sideOffset={4}
      >
        {[{ value: NO_KIND, label: noneLabel }, ...options].map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className={cn(
              "cursor-pointer",
              isLight
                ? "text-gray-800"
                : "text-white hover:bg-purple-400/30 focus:bg-purple-400/30 data-[highlighted]:bg-purple-400/30",
              option.value === NO_KIND && (isLight ? "text-gray-500" : "text-white/60"),
            )}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

/** "Nov 12, 2026" in the viewer's time zone. */
export const formatUploadDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** "Nov 12, 2026, 3:38 PM" in the viewer's time zone. */
export const formatUploadStamp = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

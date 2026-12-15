import { useEffect, useMemo, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { ArrowDown, ArrowUp, Download, FolderOpen, Loader2, Search, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { pageHeaderAtom, themeAtom } from "@/atoms/NavigationAtom";
import {
  CHECK_STUB_KIND_LABEL,
  CHECK_STUB_PURPOSE,
  DOCUMENT_KINDS,
  RECORD_TYPES,
  RECORD_TYPE_ORDER,
  documentKindLabel,
  kindsForRecordType,
} from "@/config/documentKinds";
import {
  checkStubOneLine,
  recordKey,
  useDocumentActions,
  useDocumentLibrary,
  useDocumentRecords,
} from "@/hooks/useDocuments";
import { downloadStoredFile, formatBytes } from "@/lib/fileStorage";
import { cn } from "@/lib/utils";
import { Z_INDEX } from "@/lib/zIndex";
import type { DocumentFile, RecordType } from "@/types/documents";
import { LoadError } from "../AccountingComponents/LoadError";
import { DocumentDetailPanel, type LinkView } from "./DocumentDetailPanel";
import { DocumentUploadModal } from "./DocumentUploadModal";
import {
  CategoryTag,
  type DocumentCategory,
  type FileTypeGroup,
  FILE_TYPE_INFO,
  FileTypeIcon,
  fileTypeLabel,
  fileTypeOf,
  formatUploadDate,
  formatUploadStamp,
} from "./documentUi";

type CategoryFilter = "all" | DocumentCategory;
type SortKey = "name" | "size" | "uploaded";

export interface DocumentRow {
  file: DocumentFile;
  categories: Set<DocumentCategory>;
  links: LinkView[];
  kindLabels: string[];
  fileType: FileTypeGroup;
  searchText: string;
}

const PAGE_SIZE = 50;
// Document takes whatever is left, so the table fits the page with no sideways scroll on most screens.
const COLUMN_WIDTHS = [undefined, 196, 440, 96, 168, 60];
const COLUMN_COUNT = COLUMN_WIDTHS.length;

// Radix Select reserves "" for clearing back to the placeholder, so these need real values.
const ALL = "__all__";
const NO_KIND = "__none__";

const CATEGORY_CHIPS: { id: CategoryFilter; label: string }[] = [
  { id: "all", label: "All" },
  ...RECORD_TYPE_ORDER.map((type) => ({ id: type as CategoryFilter, label: RECORD_TYPES[type].plural })),
  { id: "check", label: "Check Stubs" },
  { id: "unlinked", label: "Unlinked" },
];

const FILE_TYPE_OPTIONS: { value: FileTypeGroup; label: string }[] = [
  { value: "pdf", label: "PDF" },
  { value: "image", label: "Images" },
  { value: "word", label: "Word" },
  { value: "spreadsheet", label: "Spreadsheets & CSV" },
  { value: "other", label: "Other" },
];

const isCheckStub = (file: DocumentFile) => file.purpose === CHECK_STUB_PURPOSE;

const countLabel = (n: number) => `${n.toLocaleString()} ${n === 1 ? "document" : "documents"}`;

const buildRow = (
  file: DocumentFile,
  summaries: ReturnType<typeof useDocumentRecords>["byKey"],
  recordsLoaded: boolean,
): DocumentRow => {
  const links: LinkView[] = file.links.map((link) => {
    const summary = summaries.get(recordKey(link.recordType, link.recordId));
    return { link, summary, missing: recordsLoaded && !summary };
  });
  const categories = new Set<DocumentCategory>(links.map((view) => view.link.recordType));
  if (isCheckStub(file)) categories.add("check");
  if (categories.size === 0) categories.add("unlinked");
  const kindLabels = isCheckStub(file)
    ? [CHECK_STUB_KIND_LABEL]
    : Array.from(new Set(file.links.map((link) => documentKindLabel(link.documentKind)).filter(Boolean)));
  const stub = file.checkStub;
  return {
    file,
    categories,
    links,
    kindLabels,
    fileType: fileTypeOf(file.contentType, file.filename),
    searchText: [
      file.filename,
      file.uploadedBy ?? "",
      ...kindLabels,
      ...file.links.map((link) => link.label ?? ""),
      ...links.flatMap((view) =>
        view.summary ? [view.summary.title, view.summary.oneLine, ...view.summary.facts.map((f) => f.value)] : [],
      ),
      ...(stub ? [stub.checkNumber ?? "", stub.operator ?? "", stub.owner ?? "", stub.checkAmount ?? ""] : []),
    ]
      .join(" ")
      .toLowerCase(),
  };
};

/** The links in a category: a Leases view only looks at a file's lease links. */
const linksInCategory = (row: DocumentRow, category: CategoryFilter) =>
  category === "all" || category === "check" || category === "unlinked"
    ? row.file.links
    : row.file.links.filter((link) => link.recordType === category);

export const DocumentsScreen = () => {
  const isLight = useAtomValue(themeAtom) === "light";
  const setPageHeader = useSetAtom(pageHeaderAtom);
  const { files, loading, error, reload } = useDocumentLibrary();
  const records = useDocumentRecords();
  const actions = useDocumentActions();

  const [category, setCategory] = useState<CategoryFilter>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<FileTypeGroup | "">("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "uploaded", desc: true });
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  useEffect(() => {
    setPageHeader({
      title: "Documents",
      subtitle: "Every file uploaded to a lease, deed, well, contact or check",
    });
    return () => setPageHeader({});
  }, [setPageHeader]);

  const rows = useMemo(
    () => files.map((file) => buildRow(file, records.byKey, records.loaded)),
    [files, records.byKey, records.loaded],
  );

  const counts = useMemo(() => {
    const result: Record<CategoryFilter, number> = {
      all: rows.length,
      lease: 0,
      title_document: 0,
      well: 0,
      party: 0,
      check: 0,
      unlinked: 0,
    };
    rows.forEach((row) => row.categories.forEach((c) => (result[c] += 1)));
    return result;
  }, [rows]);

  const kindOptions = useMemo(() => {
    if (category === "check" || category === "unlinked") return [];
    const listed = category === "all" ? DOCUMENT_KINDS : kindsForRecordType(category);
    const options = listed.map((kind) => ({ value: kind.value, label: kind.label }));
    // Kinds saved by another client or since removed from the list stay filterable.
    const known = new Set(options.map((option) => option.value));
    rows.forEach((row) =>
      linksInCategory(row, category).forEach((link) => {
        if (link.documentKind && !known.has(link.documentKind)) {
          known.add(link.documentKind);
          options.push({ value: link.documentKind, label: link.documentKind });
        }
      }),
    );
    if (category === "all") options.push({ value: CHECK_STUB_PURPOSE, label: CHECK_STUB_KIND_LABEL });
    return [{ value: NO_KIND, label: "No kind" }, ...options];
  }, [category, rows]);

  const visibleRows = useMemo(() => {
    const tokens = searchTerm.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matchesKind = (row: DocumentRow) => {
      if (!kindFilter) return true;
      if (kindFilter === CHECK_STUB_PURPOSE) return isCheckStub(row.file);
      if (isCheckStub(row.file)) return false;
      const links = linksInCategory(row, category);
      if (kindFilter === NO_KIND) return links.length > 0 && links.some((link) => !link.documentKind);
      return links.some((link) => link.documentKind === kindFilter);
    };
    const filtered = rows.filter(
      (row) =>
        (category === "all" || row.categories.has(category)) &&
        matchesKind(row) &&
        (!typeFilter || row.fileType === typeFilter) &&
        tokens.every((token) => row.searchText.includes(token)),
    );
    const direction = sort.desc ? -1 : 1;
    return filtered.sort((a, b) => {
      if (sort.key === "name") return direction * a.file.filename.localeCompare(b.file.filename);
      if (sort.key === "size") return direction * ((a.file.byteSize ?? 0) - (b.file.byteSize ?? 0));
      return direction * a.file.uploadedAt.localeCompare(b.file.uploadedAt);
    });
  }, [rows, category, kindFilter, typeFilter, searchTerm, sort]);

  const pageCount = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const pageRows = visibleRows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const firstShown = currentPage * PAGE_SIZE + 1;
  const lastShown = currentPage * PAGE_SIZE + pageRows.length;
  const totalBytes = useMemo(() => visibleRows.reduce((sum, row) => sum + (row.file.byteSize ?? 0), 0), [visibleRows]);

  const selectedRow = selectedId == null ? undefined : rows.find((row) => row.file.id === selectedId);
  // A file deleted (here or elsewhere) closes its panel.
  useEffect(() => {
    if (selectedId != null && !loading && !selectedRow) setSelectedId(null);
  }, [selectedId, selectedRow, loading]);

  const filtersActive = Boolean(searchTerm.trim() || kindFilter || typeFilter);
  const clearFilters = () => {
    setSearchTerm("");
    setKindFilter("");
    setTypeFilter("");
    setPage(0);
  };

  const chooseCategory = (next: CategoryFilter) => {
    setCategory(next);
    setKindFilter("");
    setPage(0);
  };

  const toggleSort = (key: SortKey) => {
    setSort((current) => (current.key === key ? { key, desc: !current.desc } : { key, desc: key !== "name" }));
    setPage(0);
  };

  const download = async (fileId: number) => {
    setDownloadError(null);
    setDownloadingId(fileId);
    try {
      await downloadStoredFile(fileId);
    } catch (err) {
      setDownloadError((err as Error).message);
    } finally {
      setDownloadingId(null);
    }
  };

  const dividerColor = isLight ? "rgb(167 139 250 / 0.2)" : "rgb(167 139 250 / 0.15)";
  const borderColor = isLight ? "rgb(167 139 250 / 0.25)" : "rgb(167 139 250 / 0.2)";
  const containerBg = isLight ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.06)";
  const muted = isLight ? "text-gray-500" : "text-white/60";
  const outlineButton = isLight
    ? "bg-white border-purple-300 text-purple-700 hover:bg-purple-100 hover:text-purple-800"
    : "bg-white/5 border-purple-300/30 text-purple-100 hover:bg-purple-500/30 hover:text-white";
  const selectTrigger = cn(
    "w-56 shrink-0 cursor-pointer",
    isLight ? "bg-white border-purple-200 text-gray-800" : "bg-white/5 border-purple-300/30 text-white",
  );
  const selectContent = cn(
    "max-h-[320px] overflow-y-auto",
    isLight ? "bg-white border-purple-200" : "bg-[#1a1a2e] border-purple-300/30",
  );
  const selectItem = cn(
    "cursor-pointer",
    isLight ? "text-gray-800" : "text-white hover:bg-purple-400/30 focus:bg-purple-400/30 data-[highlighted]:bg-purple-400/30",
  );

  const sortHeader = (label: string, sortKey: SortKey, align?: "right") => {
    const active = sort.key === sortKey;
    const Arrow = sort.desc ? ArrowDown : ArrowUp;
    return (
      <th
        aria-sort={active ? (sort.desc ? "descending" : "ascending") : "none"}
        className={cn("px-4 py-3", align === "right" && "text-right")}
      >
        <button
          type="button"
          onClick={() => toggleSort(sortKey)}
          className={cn(
            "inline-flex items-center gap-1 uppercase tracking-wider cursor-pointer rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-purple-400",
            active ? (isLight ? "text-purple-700" : "text-white") : "hover:text-current",
          )}
        >
          {label}
          <Arrow className={cn("size-3.5", !active && "opacity-0")} aria-hidden />
        </button>
      </th>
    );
  };

  const renderLinkedCell = (row: DocumentRow) => {
    const { file } = row;
    if (isCheckStub(file)) {
      return (
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <CategoryTag category="check" isLight={isLight} />
            <span className="truncate text-white/90">{file.checkStub?.operator || "Revenue check"}</span>
          </div>
          <div className={cn("truncate text-xs mt-0.5", muted)}>{checkStubOneLine(file.checkStub)}</div>
        </div>
      );
    }
    if (row.links.length === 0) {
      return (
        <div className="flex items-center gap-2">
          <CategoryTag category="unlinked" isLight={isLight} />
          <span className={cn("text-xs", muted)}>Not linked to a record</span>
        </div>
      );
    }
    const [first, ...rest] = row.links;
    const title = first.summary?.title ?? `${RECORD_TYPES[first.link.recordType].label} #${first.link.recordId}`;
    return (
      <div className="min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <CategoryTag category={first.link.recordType} isLight={isLight} />
          <span className={cn("truncate", first.missing ? muted : "text-white/90")} title={title}>
            {title}
          </span>
          {rest.length > 0 && (
            <span
              className={cn(
                "shrink-0 rounded-[5px] px-1.5 text-[11px] font-semibold",
                isLight ? "bg-purple-100 text-purple-700" : "bg-white/10 text-white/80",
              )}
              title={rest
                .map(
                  (view) =>
                    `${RECORD_TYPES[view.link.recordType].label}: ${
                      view.summary?.title ?? `#${view.link.recordId}`
                    }`,
                )
                .join("\n")}
            >
              +{rest.length}
            </span>
          )}
        </div>
        <div className={cn("truncate text-xs mt-0.5", muted)}>
          {first.missing ? "This record was deleted" : first.summary?.oneLine || " "}
        </div>
      </div>
    );
  };

  const renderRow = (row: DocumentRow) => {
    const { file } = row;
    const selected = file.id === selectedId;
    const label = file.links.find((link) => link.label)?.label;
    return (
      <tr
        key={file.id}
        onClick={() => setSelectedId(file.id)}
        className={cn(
          "border-b last:border-b-0 cursor-pointer transition-colors",
          isLight ? "border-purple-100" : "border-purple-300/10",
          selected
            ? isLight
              ? "bg-purple-200/60"
              : "bg-purple-500/20"
            : isLight
              ? "hover:bg-purple-300/30"
              : "hover:bg-purple-500/[0.12]",
        )}
      >
        <td className="px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeIcon contentType={file.contentType} filename={file.filename} isLight={isLight} className="size-5" />
            <div className="min-w-0">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setSelectedId(file.id);
                }}
                aria-label={`Show details for ${file.filename}`}
                className="block max-w-full truncate text-left font-medium text-white hover:underline cursor-pointer rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                title={file.filename}
              >
                {file.filename}
              </button>
              <div className={cn("truncate text-xs", muted)} title={label ?? undefined}>
                {[fileTypeLabel(file.contentType, file.filename), label].filter(Boolean).join(" · ")}
              </div>
            </div>
          </div>
        </td>
        <td className="px-4 py-3">
          {row.kindLabels.length ? (
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="truncate text-white/90" title={row.kindLabels.join(", ")}>
                {row.kindLabels[0]}
              </span>
              {row.kindLabels.length > 1 && (
                <span className={cn("shrink-0 text-xs", muted)}>+{row.kindLabels.length - 1}</span>
              )}
            </span>
          ) : (
            <span className={cn("text-xs italic", muted)}>{row.links.length ? "No kind" : "—"}</span>
          )}
        </td>
        <td className="px-4 py-3">{renderLinkedCell(row)}</td>
        <td className="px-4 py-3 text-right tabular-nums text-white/80 whitespace-nowrap">{formatBytes(file.byteSize)}</td>
        <td className="px-4 py-3">
          <span className="block truncate text-white/90" title={formatUploadStamp(file.uploadedAt)}>
            {formatUploadDate(file.uploadedAt)}
          </span>
          <span className={cn("block truncate text-xs", muted)}>{file.uploadedBy ? `by ${file.uploadedBy}` : " "}</span>
        </td>
        <td className="px-3 py-3">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              download(file.id);
            }}
            disabled={downloadingId === file.id}
            aria-label={`Download ${file.filename}`}
            title="Download"
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-md transition-colors cursor-pointer disabled:opacity-50",
              isLight
                ? "text-purple-600 hover:text-purple-800 hover:bg-purple-100"
                : "text-purple-300 hover:text-purple-100 hover:bg-purple-500/20",
            )}
          >
            {downloadingId === file.id ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          </button>
        </td>
      </tr>
    );
  };

  const renderBody = () => {
    if (loading) {
      return (
        <tr>
          <td colSpan={COLUMN_COUNT} className="text-center py-16">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 rounded-full border-4 border-purple-300/20 border-t-purple-400 animate-spin" />
              <span className={cn("text-sm", muted)}>Loading documents…</span>
            </div>
          </td>
        </tr>
      );
    }
    if (error && files.length === 0) {
      return (
        <tr>
          <td colSpan={COLUMN_COUNT}>
            <LoadError what="documents" message={error} onRetry={reload} isLight={isLight} />
          </td>
        </tr>
      );
    }
    if (files.length === 0) {
      return (
        <tr>
          <td colSpan={COLUMN_COUNT} className="py-16">
            <div className="flex flex-col items-center gap-3 text-center">
              <FolderOpen className={cn("size-8", isLight ? "text-purple-400" : "text-purple-300/60")} />
              <p className="text-white/90">No documents yet</p>
              <p className={cn("max-w-md text-sm", muted)}>
                Files uploaded to a lease, deed, well or contact show up here. You can also upload them here and link
                them later.
              </p>
              <Button onClick={() => setUploadOpen(true)} className="mt-1 bg-purple-600 hover:bg-purple-700 cursor-pointer">
                <Upload className="w-4 h-4" />
                Upload Documents
              </Button>
            </div>
          </td>
        </tr>
      );
    }
    if (visibleRows.length === 0) {
      return (
        <tr>
          <td colSpan={COLUMN_COUNT} className="py-16">
            <div className="flex flex-col items-center gap-2 text-center">
              <p className={muted}>
                {category === "unlinked" && !filtersActive
                  ? "Every document is linked to a record."
                  : category === "check" && !filtersActive
                    ? "No check stubs yet. Stubs read on Revenue Check Input will show up here."
                    : "No documents match."}
              </p>
              {filtersActive && (
                <Button variant="ghost" size="sm" onClick={clearFilters} className="cursor-pointer text-purple-300 hover:text-purple-100 hover:bg-purple-500/20">
                  Clear search and filters
                </Button>
              )}
            </div>
          </td>
        </tr>
      );
    }
    return pageRows.map(renderRow);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Show documents for"
          className="flex flex-wrap gap-1 p-1 rounded-xl bg-white/5 border border-purple-300/20"
        >
          {CATEGORY_CHIPS.map((chip) => {
            const active = category === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                onClick={() => chooseCategory(chip.id)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-purple-600 text-white"
                    : isLight
                      ? "text-purple-700 hover:bg-purple-200/60"
                      : "text-purple-100 hover:bg-purple-500/30 hover:text-white",
                )}
              >
                {chip.label}
                <span
                  className={cn(
                    "rounded-[5px] px-1.5 text-[11px] font-semibold tabular-nums",
                    active ? "bg-black/20" : "bg-white/10",
                    chip.id === "unlinked" && counts.unlinked > 0 && !active && (isLight ? "bg-amber-100 text-amber-800" : "bg-amber-500/20 text-amber-200"),
                  )}
                >
                  {counts[chip.id].toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
        <Button onClick={() => setUploadOpen(true)} className="bg-purple-600 hover:bg-purple-700 cursor-pointer">
          <Upload className="w-4 h-4" />
          Upload Documents
        </Button>
      </div>

      {records.error && (
        <div
          role="alert"
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border text-sm",
            isLight ? "bg-amber-50 border-amber-300 text-amber-900" : "bg-amber-500/10 border-amber-400/30 text-amber-200",
          )}
        >
          <span>Couldn&apos;t load the linked records&apos; details, so links show as record numbers. {records.error}</span>
          <button type="button" onClick={records.reload} className="underline underline-offset-2 cursor-pointer">
            Try again
          </button>
        </div>
      )}

      {downloadError && (
        <div role="alert" className="p-3 bg-red-500/10 border border-red-500/40 rounded-lg flex items-center justify-between">
          <p className="text-sm text-red-300">Couldn&apos;t download: {downloadError}</p>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setDownloadError(null)}
            className="text-red-400 hover:text-red-200 ml-4 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="rounded-xl border" style={{ borderColor, background: containerBg }}>
        <div className="flex flex-wrap items-center gap-3 px-5 py-4 border-b rounded-t-xl" style={{ borderColor: dividerColor }}>
          <div className="relative flex-1 min-w-[16rem]">
            <Search
              className={cn("absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4", isLight ? "text-gray-400" : "text-purple-300/60")}
            />
            <Input
              aria-label="Search documents"
              placeholder="Search file name, label, lessor, API #, operator…"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(0);
              }}
              className={cn(
                "pl-9 h-9 border",
                isLight
                  ? "bg-white border-purple-200 text-gray-800 placeholder:text-gray-400"
                  : "bg-white/5 border-purple-300/30 text-white placeholder:text-purple-300/40",
              )}
            />
          </div>
          {kindOptions.length > 0 && (
            <Select
              value={kindFilter || ALL}
              onValueChange={(next) => {
                setKindFilter(next === ALL ? "" : next);
                setPage(0);
              }}
            >
              <SelectTrigger aria-label="Filter by kind" className={selectTrigger}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent
                // Portals to <body>, so it needs its own layer to stay above the fixed app bar.
                style={{ zIndex: Z_INDEX.modalDropdown }}
                className={selectContent}
                position="popper"
                sideOffset={4}
              >
                {[{ value: ALL, label: "All kinds" }, ...kindOptions].map((option) => (
                  <SelectItem key={option.value} value={option.value} className={selectItem}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select
            value={typeFilter || ALL}
            onValueChange={(next) => {
              setTypeFilter(next === ALL ? "" : (next as FileTypeGroup));
              setPage(0);
            }}
          >
            <SelectTrigger aria-label="Filter by file type" className={cn(selectTrigger, "w-48")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent style={{ zIndex: Z_INDEX.modalDropdown }} className={selectContent} position="popper" sideOffset={4}>
              <SelectItem value={ALL} className={selectItem}>
                All file types
              </SelectItem>
              {FILE_TYPE_OPTIONS.map((option) => {
                const info = FILE_TYPE_INFO[option.value];
                return (
                  <SelectItem key={option.value} value={option.value} className={selectItem}>
                    <info.icon aria-hidden className={cn("size-4", isLight ? info.light : info.dark)} />
                    {option.label}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1160px] text-sm" style={{ tableLayout: "fixed" }}>
            <caption className="sr-only">Documents</caption>
            <colgroup>
              {COLUMN_WIDTHS.map((width, i) => (
                <col key={i} style={width ? { width } : undefined} />
              ))}
            </colgroup>
            <thead>
              <tr
                className={cn("border-b text-left text-xs font-semibold uppercase tracking-wider", isLight ? "text-gray-500" : "text-purple-200/80")}
                style={{ borderColor: dividerColor }}
              >
                {sortHeader("Document", "name")}
                <th className="px-4 py-3">Kind</th>
                <th className="px-4 py-3">Linked To</th>
                {sortHeader("Size", "size", "right")}
                {sortHeader("Uploaded", "uploaded")}
                <th className="px-3 py-3">
                  <span className="sr-only">Download</span>
                </th>
              </tr>
            </thead>
            <tbody>{renderBody()}</tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t rounded-b-xl" style={{ borderColor: dividerColor }}>
          <span className={cn("text-xs", muted)}>
            {visibleRows.length
              ? `${
                  visibleRows.length > PAGE_SIZE
                    ? `Showing ${firstShown}–${lastShown} of ${countLabel(visibleRows.length)}`
                    : countLabel(visibleRows.length)
                } · ${formatBytes(totalBytes)}`
              : loading
                ? ""
                : "No documents to show"}
          </span>
          {pageCount > 1 && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
                className={cn("cursor-pointer", outlineButton)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= pageCount - 1}
                onClick={() => setPage(currentPage + 1)}
                className={cn("cursor-pointer", outlineButton)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      </div>

      {selectedRow && (
        <DocumentDetailPanel
          key={selectedRow.file.id}
          file={selectedRow.file}
          links={selectedRow.links}
          records={records}
          actions={actions}
          isLight={isLight}
          onClose={() => setSelectedId(null)}
        />
      )}

      {uploadOpen && (
        <DocumentUploadModal
          defaultRecordType={RECORD_TYPE_ORDER.includes(category as RecordType) ? (category as RecordType) : null}
          records={records}
          actions={actions}
          isLight={isLight}
          onClose={() => setUploadOpen(false)}
        />
      )}
    </div>
  );
};

export default DocumentsScreen;

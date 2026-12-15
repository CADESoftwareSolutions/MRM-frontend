import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowUpRight, Download, ExternalLink, Link2, Loader2, Trash2, Unlink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CHECK_STUB_PURPOSE, RECORD_TYPES, RECORD_TYPE_ORDER, recordRoute } from "@/config/documentKinds";
import {
  checkStubFacts,
  useDocumentActions,
  useDocumentRecords,
} from "@/hooks/useDocuments";
import { downloadStoredFile, formatBytes, getStoredFileUrl } from "@/lib/fileStorage";
import { cn } from "@/lib/utils";
import { Z_INDEX } from "@/lib/zIndex";
import type { DocumentFile, DocumentLink, RecordFact, RecordSummary, RecordType } from "@/types/documents";
import { Modal } from "../modals/Modal";
import { RecordPicker } from "./RecordPicker";
import {
  CategoryTag,
  FileTypeIcon,
  KindSelect,
  canPreview,
  fileTypeLabel,
  formatUploadStamp,
} from "./documentUi";

export interface LinkView {
  link: DocumentLink;
  summary?: RecordSummary;
  /** The records have loaded and this one isn't among them: it was deleted after the file was linked. */
  missing: boolean;
}

type Records = ReturnType<typeof useDocumentRecords>;
type Actions = ReturnType<typeof useDocumentActions>;

interface DocumentDetailPanelProps {
  file: DocumentFile;
  links: LinkView[];
  records: Records;
  actions: Actions;
  isLight: boolean;
  onClose: () => void;
}

const APP_BAR_HEIGHT = 64;

type PreviewState =
  | { status: "loading" }
  | { status: "ready"; url: string }
  | { status: "unavailable" }
  | { status: "error"; message: string };

const FactGrid = ({ facts, isLight }: { facts: RecordFact[]; isLight: boolean }) => (
  <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-1.5 text-sm">
    {facts.map((fact) => (
      <div key={fact.label} className="contents">
        <dt className={isLight ? "text-gray-500" : "text-white/55"}>{fact.label}</dt>
        <dd className="min-w-0 break-words text-white/90">{fact.value}</dd>
      </div>
    ))}
  </dl>
);

const SectionHeading = ({ children, isLight, action }: { children: React.ReactNode; isLight: boolean; action?: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-3">
    <h3 className={cn("text-xs font-semibold uppercase tracking-wider", isLight ? "text-gray-500" : "text-purple-200/80")}>
      {children}
    </h3>
    {action}
  </div>
);

interface LinkCardProps {
  view: LinkView;
  actions: Actions;
  isLight: boolean;
  onError: (message: string) => void;
}

/** One linked record: its basic info (different per record type), plus this link's kind and label. */
const LinkCard = ({ view, actions, isLight, onError }: LinkCardProps) => {
  const { link, summary, missing } = view;
  const [label, setLabel] = useState(link.label ?? "");
  const [saving, setSaving] = useState<"kind" | "label" | "unlink" | null>(null);
  const typeLabel = RECORD_TYPES[link.recordType].label;
  const title = summary?.title ?? `${typeLabel} #${link.recordId}`;

  useEffect(() => setLabel(link.label ?? ""), [link.label]);

  const run = async (what: "kind" | "label" | "unlink", task: () => Promise<unknown>) => {
    setSaving(what);
    try {
      await task();
    } catch (err) {
      onError((err as Error).message);
      if (what === "label") setLabel(link.label ?? "");
    } finally {
      setSaving(null);
    }
  };

  const saveLabel = () => {
    if (label.trim() === (link.label ?? "")) return;
    run("label", () => actions.updateLink(link.attachmentId, { label }));
  };

  return (
    <div className={cn("rounded-lg border p-4 space-y-3", isLight ? "bg-white border-purple-200" : "bg-white/5 border-purple-300/20")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <CategoryTag category={link.recordType} isLight={isLight} />
            <span className={cn("font-semibold truncate", missing ? "text-white/60" : "text-white")} title={title}>
              {title}
            </span>
          </div>
          {missing && <p className="mt-1 text-xs text-red-300">This {typeLabel.toLowerCase()} was deleted.</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!missing && (
            <Link
              href={recordRoute(link.recordType, link.recordId)}
              className={cn(
                "inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm transition-colors",
                isLight ? "text-purple-700 hover:bg-purple-100" : "text-purple-200 hover:bg-purple-500/20 hover:text-white",
              )}
            >
              Open
              <ArrowUpRight className="size-3.5" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => run("unlink", () => actions.unlink(link.attachmentId))}
            disabled={saving === "unlink"}
            aria-label={`Unlink from ${title}`}
            title={`Unlink from this ${typeLabel.toLowerCase()}. The file stays here.`}
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-md transition-colors cursor-pointer disabled:opacity-50",
              isLight ? "text-gray-500 hover:text-red-700 hover:bg-red-50" : "text-white/60 hover:text-red-200 hover:bg-red-500/20",
            )}
          >
            {saving === "unlink" ? <Loader2 className="size-4 animate-spin" /> : <Unlink className="size-4" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className={cn("text-xs", isLight ? "text-gray-500" : "text-white/55")}>Kind</span>
          <KindSelect
            recordType={link.recordType}
            value={link.documentKind}
            onChange={(documentKind) => run("kind", () => actions.updateLink(link.attachmentId, { documentKind }))}
            disabled={saving === "kind"}
            isLight={isLight}
            className="w-full"
            aria-label={`Kind on ${title}`}
          />
        </label>
        <label className="space-y-1">
          <span className={cn("text-xs", isLight ? "text-gray-500" : "text-white/55")}>Label</span>
          <Input
            value={label}
            maxLength={255}
            placeholder="Optional"
            disabled={saving === "label"}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={saveLabel}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") {
                e.stopPropagation();
                setLabel(link.label ?? "");
              }
            }}
            aria-label={`Label on ${title}`}
            className={cn(
              "h-9",
              isLight
                ? "bg-white border-purple-200 text-gray-800 placeholder:text-gray-400"
                : "bg-white/5 border-purple-300/30 text-white placeholder:text-purple-300/40",
            )}
          />
        </label>
      </div>

      {summary && summary.facts.length > 0 && <FactGrid facts={summary.facts} isLight={isLight} />}
      {!summary && !missing && (
        <p className={cn("text-sm", isLight ? "text-gray-500" : "text-white/55")}>Loading {typeLabel.toLowerCase()} details…</p>
      )}
    </div>
  );
};

interface AddLinkFormProps {
  file: DocumentFile;
  records: Records;
  actions: Actions;
  isLight: boolean;
  onDone: () => void;
  onError: (message: string) => void;
}

const AddLinkForm = ({ file, records, actions, isLight, onDone, onError }: AddLinkFormProps) => {
  const [recordType, setRecordType] = useState<RecordType>(file.links[0]?.recordType ?? "lease");
  const [record, setRecord] = useState<RecordSummary | null>(null);
  const [documentKind, setDocumentKind] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const linkedIds = new Set(file.links.filter((l) => l.recordType === recordType).map((l) => l.recordId));

  const submit = async () => {
    if (!record) return;
    setSaving(true);
    try {
      await actions.link(file.id, { recordType, recordId: record.id }, { documentKind, label });
      onDone();
    } catch (err) {
      onError((err as Error).message);
      setSaving(false);
    }
  };

  const fieldLabel = cn("text-xs", isLight ? "text-gray-500" : "text-white/55");
  return (
    <div className={cn("rounded-lg border border-dashed p-4 space-y-3", isLight ? "border-purple-300 bg-purple-50/60" : "border-purple-300/30 bg-purple-500/5")}>
      <div className="grid grid-cols-[9rem_1fr] gap-2">
        <label className="space-y-1">
          <span className={fieldLabel}>Record type</span>
          <Select
            value={recordType}
            onValueChange={(next) => {
              setRecordType(next as RecordType);
              setRecord(null);
              setDocumentKind(null);
            }}
          >
            <SelectTrigger
              aria-label="Record type"
              className={cn("h-9 w-full cursor-pointer", isLight ? "bg-white border-purple-200 text-gray-800" : "bg-white/5 border-purple-300/30 text-white")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              style={{ zIndex: Z_INDEX.modalDropdown }}
              className={isLight ? "bg-white border-purple-200" : "bg-[#1a1a2e] border-purple-300/30"}
              position="popper"
              sideOffset={4}
            >
              {RECORD_TYPE_ORDER.map((type) => (
                <SelectItem
                  key={type}
                  value={type}
                  className={cn("cursor-pointer", isLight ? "text-gray-800" : "text-white hover:bg-purple-400/30 focus:bg-purple-400/30 data-[highlighted]:bg-purple-400/30")}
                >
                  {RECORD_TYPES[type].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1 min-w-0">
          <span className={fieldLabel}>{RECORD_TYPES[recordType].label}</span>
          <RecordPicker
            recordType={recordType}
            records={records.directory[recordType]}
            value={record?.id ?? null}
            onChange={setRecord}
            loading={records.loading}
            excludeIds={linkedIds}
            isLight={isLight}
            aria-label={RECORD_TYPES[recordType].label}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className={fieldLabel}>Kind</span>
          <KindSelect
            recordType={recordType}
            value={documentKind}
            onChange={setDocumentKind}
            isLight={isLight}
            className="w-full"
            aria-label="Kind"
          />
        </label>
        <label className="space-y-1">
          <span className={fieldLabel}>Label</span>
          <Input
            value={label}
            maxLength={255}
            placeholder="Optional"
            onChange={(e) => setLabel(e.target.value)}
            aria-label="Label"
            className={cn(
              "h-9",
              isLight
                ? "bg-white border-purple-200 text-gray-800 placeholder:text-gray-400"
                : "bg-white/5 border-purple-300/30 text-white placeholder:text-purple-300/40",
            )}
          />
        </label>
      </div>
      {record?.oneLine && <p className={cn("text-xs", isLight ? "text-gray-500" : "text-white/55")}>{record.oneLine}</p>}
      <div className="flex justify-end gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onDone}
          className={cn("cursor-pointer", isLight ? "text-gray-700 hover:bg-gray-100" : "text-white/80 hover:bg-white/10 hover:text-white")}
        >
          Cancel
        </Button>
        <Button size="sm" onClick={submit} disabled={!record || saving} className="bg-purple-600 hover:bg-purple-700 cursor-pointer">
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
          Link
        </Button>
      </div>
    </div>
  );
};

interface DeleteDocumentModalProps {
  file: DocumentFile;
  links: LinkView[];
  isLight: boolean;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

const DeleteDocumentModal = ({ file, links, isLight, onConfirm, onCancel }: DeleteDocumentModalProps) => {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = async () => {
    setDeleting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError((err as Error).message);
      setDeleting(false);
    }
  };
  return (
    <Modal onClose={deleting ? undefined : onCancel} closeOnBackdropClick={!deleting} maxWidthClassName="max-w-md" portal isLight={isLight}>
      <div className="p-6 space-y-4">
        <h2 className="text-white text-lg font-semibold">Delete Document</h2>
        <p className="text-purple-200 text-sm">
          Delete <span className="text-white font-medium break-all">{file.filename}</span>? The file is removed from
          storage
          {links.length > 0 ? ` and from ${links.length === 1 ? "the record" : `all ${links.length} records`} it's linked to:` : "."}{" "}
          This can&apos;t be undone.
        </p>
        {links.length > 0 && (
          <ul className="space-y-1.5">
            {links.map(({ link, summary }) => (
              <li key={link.attachmentId} className="flex items-center gap-2 text-sm min-w-0">
                <CategoryTag category={link.recordType} isLight={isLight} />
                <span className="truncate text-white/90">{summary?.title ?? `#${link.recordId}`}</span>
              </li>
            ))}
          </ul>
        )}
        {links.length > 0 && (
          <p className={cn("text-xs", isLight ? "text-gray-500" : "text-white/55")}>
            To take it off one record but keep the file, unlink it instead.
          </p>
        )}
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex gap-3 justify-end">
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={deleting}
            className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white cursor-pointer"
          >
            Cancel
          </Button>
          <Button onClick={confirm} disabled={deleting} className="bg-red-600 hover:bg-red-700 text-white cursor-pointer">
            {deleting && <Loader2 className="size-4 animate-spin" />}
            Delete
          </Button>
        </div>
      </div>
    </Modal>
  );
};

/** Slide-in panel with everything about one document: preview, linked records and their info, and file details. */
export const DocumentDetailPanel = ({ file, links, records, actions, isLight, onClose }: DocumentDetailPanelProps) => {
  const [preview, setPreview] = useState<PreviewState>({ status: "loading" });
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState<"download" | "open" | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previewable = canPreview(file.contentType);
  const isCheckStub = file.purpose === CHECK_STUB_PURPOSE;

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!previewable) return;
    let cancelled = false;
    getStoredFileUrl(file.id, { inline: true })
      .then((result) => {
        if (!cancelled) setPreview(result.inline ? { status: "ready", url: result.url } : { status: "unavailable" });
      })
      .catch((err: Error) => {
        if (!cancelled) setPreview({ status: "error", message: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [file.id, previewable]);

  // Escape closes the panel, unless it's closing a dropdown or the delete dialog first.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || deleting) return;
      if (document.querySelector("[data-radix-popper-content-wrapper]")) return;
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [deleting, onClose]);

  const run = async (what: "download" | "open", task: () => Promise<void>) => {
    setBusy(what);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const openInNewTab = () =>
    run("open", async () => {
      // A fresh link each time: they expire a few minutes after they're made.
      const { url } = await getStoredFileUrl(file.id, { inline: true });
      window.open(url, "_blank", "noopener,noreferrer");
    });

  const muted = isLight ? "text-gray-500" : "text-white/55";
  const outlineButton = isLight
    ? "bg-white border-purple-300 text-purple-700 hover:bg-purple-100 hover:text-purple-800"
    : "bg-white/5 border-purple-300/30 text-purple-100 hover:bg-purple-500/30 hover:text-white";
  const typeLabel = fileTypeLabel(file.contentType, file.filename);

  const fileFacts: RecordFact[] = [
    { label: "File name", value: file.filename },
    { label: "Type", value: typeLabel },
    { label: "Size", value: formatBytes(file.byteSize) || "Unknown" },
    { label: "Uploaded", value: formatUploadStamp(file.uploadedAt) },
    { label: "Uploaded by", value: file.uploadedBy ?? "Unknown" },
    { label: "Stored in", value: file.storageBackend === "s3" ? "Amazon S3" : `Local storage (${file.storageBackend})` },
    { label: "File ID", value: String(file.id) },
  ];

  const panel = (
    <div className={cn("dashboard-content", isLight && "light-theme")}>
      <aside
        role="dialog"
        aria-modal="false"
        aria-labelledby="document-panel-title"
        className={cn(
          "fixed right-0 bottom-0 flex w-[min(100vw,38rem)] flex-col border-l shadow-2xl",
          isLight ? "border-purple-200 text-gray-900" : "border-purple-300/30 text-white",
        )}
        style={{
          top: APP_BAR_HEIGHT,
          // Below the app bar's layer, which it never overlaps, so dropdowns and modals still open above it.
          zIndex: Z_INDEX.header - 1,
          background: isLight ? "#f8f5fd" : "#1c1a33",
        }}
      >
        <div className={cn("flex items-start gap-3 border-b px-5 py-4", isLight ? "border-purple-200" : "border-purple-300/20")}>
          <div className={cn("mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg", isLight ? "bg-purple-100" : "bg-white/5")}>
            <FileTypeIcon contentType={file.contentType} filename={file.filename} isLight={isLight} className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="document-panel-title" className="break-all text-lg font-semibold leading-snug text-white">
              {file.filename}
            </h2>
            <p className={cn("text-sm", muted)}>
              {[typeLabel, formatBytes(file.byteSize), `Uploaded ${formatUploadStamp(file.uploadedAt)}`, file.uploadedBy && `by ${file.uploadedBy}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close document details"
            className={cn(
              "shrink-0 rounded-md p-1 transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-purple-400",
              isLight ? "text-gray-400 hover:text-gray-700" : "text-purple-300 hover:text-white",
            )}
          >
            <X className="size-5" />
          </button>
        </div>

        <div className={cn("flex flex-wrap items-center gap-2 border-b px-5 py-3", isLight ? "border-purple-200" : "border-purple-300/20")}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => run("download", () => downloadStoredFile(file.id))}
            disabled={busy === "download"}
            className={cn("cursor-pointer", outlineButton)}
          >
            {busy === "download" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            Download
          </Button>
          {previewable && (
            <Button
              variant="outline"
              size="sm"
              onClick={openInNewTab}
              disabled={busy === "open" || preview.status === "unavailable"}
              className={cn("cursor-pointer", outlineButton)}
            >
              {busy === "open" ? <Loader2 className="size-4 animate-spin" /> : <ExternalLink className="size-4" />}
              Open in New Tab
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleting(true)}
            className={cn("ml-auto cursor-pointer", isLight ? "text-red-600 hover:bg-red-50 hover:text-red-700" : "text-red-300 hover:bg-red-500/20 hover:text-red-200")}
          >
            <Trash2 className="size-4" />
            Delete
          </Button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {error && (
            <div role="alert" className="flex items-start justify-between gap-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3">
              <p className="text-sm text-red-300">{error}</p>
              <button type="button" aria-label="Dismiss" onClick={() => setError(null)} className="shrink-0 text-red-400 hover:text-red-200 cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
          )}

          <section aria-label="Preview">
            {previewable ? (
              <div className={cn("overflow-hidden rounded-lg border", isLight ? "border-purple-200 bg-white" : "border-purple-300/20 bg-black/20")}>
                {preview.status === "loading" && (
                  <div className={cn("flex h-80 items-center justify-center gap-2 text-sm", muted)}>
                    <Loader2 className="size-4 animate-spin" />
                    Loading preview…
                  </div>
                )}
                {preview.status === "ready" &&
                  (file.contentType === "application/pdf" ? (
                    <iframe src={preview.url} title={`Preview of ${file.filename}`} className="block h-80 w-full bg-white" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed URL, not a static asset
                    <img src={preview.url} alt={`Preview of ${file.filename}`} className="mx-auto block max-h-80 object-contain" />
                  ))}
                {(preview.status === "unavailable" || preview.status === "error") && (
                  <p className={cn("px-4 py-10 text-center text-sm", muted)}>
                    {preview.status === "error" ? `Couldn't load a preview: ${preview.message}` : "Preview isn't available yet. Download the file to view it."}
                  </p>
                )}
              </div>
            ) : (
              <p className={cn("rounded-lg border border-dashed px-4 py-6 text-center text-sm", isLight ? "border-purple-200" : "border-purple-300/20", muted)}>
                {typeLabel} files can&apos;t be previewed here. Download the file to view it.
              </p>
            )}
          </section>

          {isCheckStub ? (
            <section className="space-y-3">
              <SectionHeading isLight={isLight}>Check Stub</SectionHeading>
              {!file.checkStub && <p className={cn("text-sm", muted)}>This stub hasn&apos;t been read yet.</p>}
              {file.checkStub?.status === "failed" && (
                <p className="text-sm text-red-300">
                  Couldn&apos;t read this stub{file.checkStub.errorMessage ? `: ${file.checkStub.errorMessage}` : "."}
                </p>
              )}
              {file.checkStub && file.checkStub.status !== "failed" && file.checkStub.status !== "succeeded" && (
                <p className={cn("text-sm", muted)}>Reading the stub…</p>
              )}
              {file.checkStub?.status === "succeeded" && <FactGrid facts={checkStubFacts(file.checkStub)} isLight={isLight} />}
              <p className={cn("text-xs", muted)}>Check stubs come from Revenue Check Input and aren&apos;t linked to records.</p>
            </section>
          ) : (
            <section className="space-y-3">
              <SectionHeading
                isLight={isLight}
                action={
                  !adding && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setAdding(true)}
                      className={cn("h-8 cursor-pointer", isLight ? "text-purple-700 hover:bg-purple-100" : "text-purple-200 hover:bg-purple-500/20 hover:text-white")}
                    >
                      <Link2 className="size-4" />
                      Link to a Record
                    </Button>
                  )
                }
              >
                Linked Records ({links.length})
              </SectionHeading>
              {links.length === 0 && !adding && (
                <p
                  className={cn(
                    "rounded-lg border px-4 py-3 text-sm",
                    isLight ? "border-amber-300 bg-amber-50 text-amber-900" : "border-amber-400/30 bg-amber-500/10 text-amber-200",
                  )}
                >
                  Not linked to any record. Link it to a lease, deed, well or contact, or delete it if it isn&apos;t needed.
                </p>
              )}
              {links.map((view) => (
                <LinkCard key={view.link.attachmentId} view={view} actions={actions} isLight={isLight} onError={setError} />
              ))}
              {adding && (
                <AddLinkForm
                  file={file}
                  records={records}
                  actions={actions}
                  isLight={isLight}
                  onDone={() => setAdding(false)}
                  onError={setError}
                />
              )}
            </section>
          )}

          <section className="space-y-3">
            <SectionHeading isLight={isLight}>File</SectionHeading>
            <FactGrid facts={fileFacts} isLight={isLight} />
          </section>
        </div>
      </aside>

      {deleting && (
        <DeleteDocumentModal
          file={file}
          links={links}
          isLight={isLight}
          onCancel={() => setDeleting(false)}
          onConfirm={async () => {
            await actions.deleteFile(file.id);
            onClose();
          }}
        />
      )}
    </div>
  );

  return createPortal(panel, document.body);
};

export default DocumentDetailPanel;

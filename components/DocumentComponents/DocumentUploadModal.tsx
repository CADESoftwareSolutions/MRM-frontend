import { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RECORD_TYPES, RECORD_TYPE_ORDER } from "@/config/documentKinds";
import { useDocumentActions, useDocumentRecords } from "@/hooks/useDocuments";
import { ACCEPTED_FILE_TYPES, formatBytes, uploadProblem } from "@/lib/fileStorage";
import { cn } from "@/lib/utils";
import { Z_INDEX } from "@/lib/zIndex";
import type { RecordSummary, RecordType } from "@/types/documents";
import { Modal, ModalHeader } from "../modals/Modal";
import { RecordPicker } from "./RecordPicker";
import { FileTypeIcon, KindSelect } from "./documentUi";

interface DocumentUploadModalProps {
  /** Preselects "Link to" (e.g. Leases when uploading from the Leases view). */
  defaultRecordType: RecordType | null;
  records: ReturnType<typeof useDocumentRecords>;
  actions: ReturnType<typeof useDocumentActions>;
  isLight: boolean;
  onClose: () => void;
}

interface QueuedFile {
  key: string;
  file: File;
  /** Why the backend would refuse it. These are skipped. */
  problem: string | null;
  status: "waiting" | "uploading" | "done" | "failed";
  error?: string;
}

const NOT_LINKED = "__none__";

const fileKey = (file: File) => `${file.name}:${file.size}:${file.lastModified}`;

export const DocumentUploadModal = ({ defaultRecordType, records, actions, isLight, onClose }: DocumentUploadModalProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [recordType, setRecordType] = useState<RecordType | null>(defaultRecordType);
  const [record, setRecord] = useState<RecordSummary | null>(null);
  const [documentKind, setDocumentKind] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [phase, setPhase] = useState<"choosing" | "uploading" | "finished">("choosing");
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  const uploadable = queue.filter((item) => !item.problem && item.status !== "done");
  const failedCount = queue.filter((item) => item.status === "failed").length;
  const doneCount = queue.filter((item) => item.status === "done").length;
  const needsRecord = recordType !== null && !record;
  const locked = phase !== "choosing";

  const addFiles = (files: FileList | null) => {
    if (!files || locked) return;
    setQueue((current) => {
      const seen = new Set(current.map((item) => item.key));
      const added = Array.from(files)
        .filter((file) => !seen.has(fileKey(file)))
        .map((file) => ({ key: fileKey(file), file, problem: uploadProblem(file), status: "waiting" as const }));
      return [...current, ...added];
    });
  };

  const setItem = (key: string, patch: Partial<QueuedFile>) =>
    setQueue((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const upload = async () => {
    const target = recordType && record ? { recordType, recordId: record.id } : undefined;
    setPhase("uploading");
    for (const [index, item] of uploadable.entries()) {
      setProgress({ current: index + 1, total: uploadable.length });
      setItem(item.key, { status: "uploading", error: undefined });
      try {
        await actions.uploadOne(item.file, target, target ? { documentKind, label } : {});
        setItem(item.key, { status: "done" });
      } catch (err) {
        setItem(item.key, { status: "failed", error: (err as Error).message });
      }
    }
    await actions.refresh().catch(() => undefined);
    setPhase("finished");
  };

  const fieldLabel = cn("text-xs", isLight ? "text-gray-500" : "text-white/55");
  const muted = isLight ? "text-gray-500" : "text-white/55";
  const selectTrigger = cn("h-9 w-full cursor-pointer", isLight ? "bg-white border-purple-200 text-gray-800" : "bg-white/5 border-purple-300/30 text-white");

  return (
    <Modal onClose={locked ? undefined : onClose} maxWidthClassName="max-w-2xl" portal isLight={isLight}>
      <ModalHeader
        title="Upload Documents"
        icon={<Upload className="size-5 text-purple-400" />}
        onClose={phase === "uploading" ? () => undefined : onClose}
        isLight={isLight}
      />
      <div className="max-h-[70vh] space-y-5 overflow-y-auto p-6">
        {!locked && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 outline-none transition-all focus-visible:ring-2 focus-visible:ring-purple-400",
              dragging ? "border-purple-400 bg-purple-500/10" : "border-purple-300/30 hover:border-purple-400/50 hover:bg-white/5",
            )}
          >
            <Upload className="size-6 text-purple-300/60" />
            <p className="text-sm text-purple-200">Click or drag files here</p>
            <p className="text-xs text-purple-300/70">PDF, Word, Excel, CSV and images, up to 25 MB each</p>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_FILE_TYPES}
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />

        {queue.length > 0 && (
          <ul className="space-y-1.5" aria-label="Files to upload">
            {queue.map((item) => (
              <li
                key={item.key}
                className={cn(
                  "flex items-center gap-3 rounded-lg border px-3 py-2",
                  isLight ? "border-purple-200 bg-white" : "border-purple-300/20 bg-white/5",
                )}
              >
                <FileTypeIcon contentType={item.file.type || null} filename={item.file.name} isLight={isLight} className="size-5" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-white" title={item.file.name}>
                    {item.file.name}
                  </p>
                  <p className={cn("text-xs", item.problem || item.status === "failed" ? "text-red-300" : muted)}>
                    {item.problem ?? (item.status === "failed" ? item.error : formatBytes(item.file.size))}
                  </p>
                </div>
                <span className="shrink-0">
                  {item.status === "uploading" && <Loader2 className="size-4 animate-spin text-purple-300" aria-label="Uploading" />}
                  {item.status === "done" && (
                    <CheckCircle2 className={cn("size-4", isLight ? "text-green-600" : "text-green-400")} aria-label="Uploaded" />
                  )}
                  {(item.problem || item.status === "failed") && <AlertCircle className="size-4 text-red-400" aria-label="Not uploaded" />}
                </span>
                {!locked && (
                  <button
                    type="button"
                    aria-label={`Remove ${item.file.name}`}
                    onClick={() => setQueue((current) => current.filter((q) => q.key !== item.key))}
                    className="shrink-0 cursor-pointer text-purple-300/70 transition-colors hover:text-red-300"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        <fieldset disabled={locked} className="space-y-3">
          <legend className="mb-2 text-sm font-semibold text-white">Link to a record</legend>
          <div className="grid grid-cols-[10rem_1fr] gap-2">
            <label className="space-y-1">
              <span className={fieldLabel}>Record type</span>
              <Select
                value={recordType ?? NOT_LINKED}
                onValueChange={(next) => {
                  setRecordType(next === NOT_LINKED ? null : (next as RecordType));
                  setRecord(null);
                  setDocumentKind(null);
                }}
              >
                <SelectTrigger aria-label="Record type" className={selectTrigger}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent
                  style={{ zIndex: Z_INDEX.modalDropdown }}
                  className={isLight ? "bg-white border-purple-200" : "bg-[#1a1a2e] border-purple-300/30"}
                  position="popper"
                  sideOffset={4}
                >
                  {[NOT_LINKED, ...RECORD_TYPE_ORDER].map((value) => (
                    <SelectItem
                      key={value}
                      value={value}
                      className={cn(
                        "cursor-pointer",
                        isLight ? "text-gray-800" : "text-white hover:bg-purple-400/30 focus:bg-purple-400/30 data-[highlighted]:bg-purple-400/30",
                      )}
                    >
                      {value === NOT_LINKED ? "Don't link yet" : RECORD_TYPES[value as RecordType].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            {recordType ? (
              <label className="min-w-0 space-y-1">
                <span className={fieldLabel}>{RECORD_TYPES[recordType].label}</span>
                <RecordPicker
                  recordType={recordType}
                  records={records.directory[recordType]}
                  value={record?.id ?? null}
                  onChange={setRecord}
                  loading={records.loading}
                  disabled={locked}
                  isLight={isLight}
                  aria-label={RECORD_TYPES[recordType].label}
                />
              </label>
            ) : (
              <p className={cn("self-end pb-2 text-sm", muted)}>
                The files go under Unlinked, ready to link from their details.
              </p>
            )}
          </div>
          {recordType && (
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className={fieldLabel}>Kind</span>
                <KindSelect
                  recordType={recordType}
                  value={documentKind}
                  onChange={setDocumentKind}
                  disabled={locked}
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
                  placeholder="Optional, e.g. Recorded copy"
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
          )}
          {record?.oneLine && <p className={cn("text-xs", muted)}>{record.oneLine}</p>}
          {recordType && <p className={cn("text-xs", muted)}>The kind and label apply to every file in this upload.</p>}
        </fieldset>
      </div>

      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4",
          isLight ? "border-purple-100" : "border-purple-300/20",
        )}
      >
        <span className={cn("text-sm", muted)} aria-live="polite">
          {phase === "uploading" && `Uploading ${progress.current} of ${progress.total}…`}
          {phase === "finished" &&
            `${doneCount} uploaded${failedCount ? `, ${failedCount} failed` : ""}${
              doneCount && recordType && record ? ` and linked to ${record.title}` : ""
            }`}
          {phase === "choosing" && needsRecord && queue.length > 0 && `Choose a ${RECORD_TYPES[recordType!].label.toLowerCase()}, or pick "Don't link yet".`}
        </span>
        <div className="flex gap-2">
          {phase === "choosing" && (
            <>
              <Button
                variant="outline"
                onClick={onClose}
                className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                onClick={upload}
                disabled={uploadable.length === 0 || needsRecord}
                className="bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                <Upload className="size-4" />
                Upload {uploadable.length || ""} {uploadable.length === 1 ? "File" : "Files"}
              </Button>
            </>
          )}
          {phase === "uploading" && (
            <Button disabled className="bg-purple-600 cursor-not-allowed">
              <Loader2 className="size-4 animate-spin" />
              Uploading
            </Button>
          )}
          {phase === "finished" && (
            <>
              {failedCount > 0 && (
                <Button
                  variant="outline"
                  onClick={upload}
                  className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white cursor-pointer"
                >
                  Retry Failed
                </Button>
              )}
              <Button onClick={onClose} className="bg-purple-600 hover:bg-purple-700 cursor-pointer">
                Done
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default DocumentUploadModal;

import { useRef, useState } from "react";
import Link from "next/link";
import { useAtomValue } from "jotai";
import { ArrowUpRight, Loader2, Upload, X } from "lucide-react";
import { useFileUpload, FileEntityType } from "@/hooks/useFileUpload";
import { themeAtom } from "@/atoms/NavigationAtom";
import { RECORD_TYPES } from "@/config/documentKinds";
import { ACCEPTED_FILE_TYPES, formatBytes, uploadProblem } from "@/lib/fileStorage";
import { cn } from "@/lib/utils";
import {
  FileTypeIcon,
  KindSelect,
  fileTypeLabel,
  formatUploadDate,
} from "../DocumentComponents/documentUi";

interface RecordDocumentsTabProps {
  entityType: FileEntityType;
  // undefined/null in "add" mode before the parent record has been saved. Attaching a
  // file requires an existing entity_id on the backend, so uploads are disabled until then.
  entityId?: number | null;
}

/** A record's documents. Each upload is also listed on the Documents page. */
export const RecordDocumentsTab = ({ entityType, entityId }: RecordDocumentsTabProps) => {
  const isLight = useAtomValue(themeAtom) === "light";
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadKind, setUploadKind] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [savingKindId, setSavingKindId] = useState<string | null>(null);
  const {
    attachments,
    loading,
    uploading,
    uploadError,
    setUploadError,
    clearUploadError,
    uploadFile,
    detachFile,
    updateFile,
    downloadFile,
  } = useFileUpload({ entityType, entityId });
  const recordNoun = RECORD_TYPES[entityType].label.toLowerCase();

  if (entityId == null) {
    return (
      <p className="text-center text-sm text-purple-300/60 py-6 border border-dashed border-purple-300/30 rounded-lg">
        Save to enable document uploads.
      </p>
    );
  }

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      const problem = uploadProblem(file);
      if (problem) {
        setUploadError(`${file.name}: ${problem}`);
        continue;
      }
      try {
        await uploadFile(file, { documentKind: uploadKind });
      } catch {
        // uploadError is already surfaced below; keep uploading the rest of the batch
      }
    }
  };

  const remove = async (id: string) => {
    setRemovingId(id);
    try {
      await detachFile(id);
    } catch (err) {
      setUploadError((err as Error).message);
    } finally {
      setRemovingId(null);
    }
  };

  const changeKind = async (id: string, documentKind: string | null) => {
    setSavingKindId(id);
    try {
      await updateFile(id, { documentKind });
    } catch (err) {
      setUploadError((err as Error).message);
    } finally {
      setSavingKindId(null);
    }
  };

  const open = async (fileId: number) => {
    try {
      await downloadFile(fileId);
    } catch (err) {
      setUploadError((err as Error).message);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-purple-200">
          Upload as
          <KindSelect
            recordType={entityType}
            value={uploadKind}
            onChange={setUploadKind}
            isLight={isLight}
            noneLabel="No kind"
            className="w-60"
            aria-label="Kind for new uploads"
          />
        </label>
        <Link
          href="/Dashboard/documents"
          className="inline-flex items-center gap-1 text-sm text-purple-300 hover:text-purple-100 underline-offset-2 hover:underline"
        >
          All documents
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div
        role="button"
        tabIndex={uploading ? -1 : 0}
        aria-disabled={uploading}
        onClick={() => !uploading && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!uploading && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!uploading) addFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-lg p-6 transition-all outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
          uploading
            ? "border-purple-300/20 opacity-60 cursor-not-allowed"
            : dragging
              ? "border-purple-400 bg-purple-500/10 cursor-pointer"
              : "border-purple-300/30 hover:border-purple-400/50 hover:bg-white/5 cursor-pointer"
        }`}
      >
        {uploading ? (
          <Loader2 className="w-6 h-6 text-purple-300/60 animate-spin" />
        ) : (
          <Upload className="w-6 h-6 text-purple-300/60" />
        )}
        <p className="text-sm text-purple-200">
          {uploading ? "Uploading…" : "Click or drag files here to attach"}
        </p>
        <p className="text-xs text-purple-300/70">PDF, Word, Excel, CSV and images, up to 25 MB each</p>
      </div>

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

      {uploadError && (
        <div role="alert" className="flex items-center justify-between gap-3 p-2 rounded-lg bg-red-500/10 border border-red-500/40">
          <p className="text-xs text-red-300">{uploadError}</p>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={clearUploadError}
            className="text-red-400 hover:text-red-200 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading && <p className="text-center text-xs text-white/40 py-2">Loading documents…</p>}

      {!loading && attachments.length > 0 && (
        <ul className="space-y-2">
          {attachments.map((a) => (
            <li
              key={a.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 rounded-lg bg-white/5 border border-purple-300/20"
            >
              <FileTypeIcon contentType={a.contentType} filename={a.originalFilename} isLight={isLight} className="w-5 h-5" />
              <button
                type="button"
                onClick={() => open(a.fileId)}
                title="Download"
                className="flex-1 min-w-[12rem] text-left cursor-pointer"
              >
                <p className="text-sm text-white truncate hover:underline">{a.originalFilename}</p>
                <p className="text-xs text-white/60">
                  {[fileTypeLabel(a.contentType, a.originalFilename), formatBytes(a.byteSize), a.createdAt && `Added ${formatUploadDate(a.createdAt)}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </button>
              <KindSelect
                recordType={entityType}
                value={a.documentKind}
                onChange={(kind) => changeKind(a.id, kind)}
                disabled={savingKindId === a.id}
                isLight={isLight}
                noneLabel="No kind"
                className={cn("w-56 h-8", savingKindId === a.id && "opacity-60")}
                aria-label={`Kind for ${a.originalFilename}`}
              />
              <button
                type="button"
                onClick={() => remove(a.id)}
                disabled={removingId === a.id}
                aria-label={`Remove ${a.originalFilename} from this ${recordNoun}`}
                title={`Remove from this ${recordNoun}. It stays on the Documents page.`}
                className="text-purple-300/70 hover:text-red-300 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
              >
                {removingId === a.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {!loading && attachments.length === 0 && (
        <p className="text-center text-xs text-white/40 py-2">No documents attached yet.</p>
      )}
    </div>
  );
};

export default RecordDocumentsTab;

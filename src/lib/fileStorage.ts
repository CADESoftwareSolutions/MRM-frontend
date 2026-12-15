import { API_URL, executeGraphQL } from "./api";
import { ATTACH_FILE_MUTATION, DETACH_FILE_MUTATION, UPDATE_FILE_ATTACHMENT_MUTATION } from "../graphql/Files";
import type { RecordType } from "@/types/documents";

/** Extensions the backend accepts (storage.py ALLOWED_EXTENSIONS), for <input accept>. */
export const ACCEPTED_FILE_TYPES = ".pdf,.doc,.docx,.jpg,.jpeg,.png,.tif,.tiff,.csv,.xls,.xlsx";
// The backend's default MAX_UPLOAD_BYTES. It's configurable there, so this only catches the obvious case early.
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const ACCEPTED_EXTENSIONS = new Set(ACCEPTED_FILE_TYPES.split(","));

/** Why the backend would refuse this file, or null if it looks fine. */
export const uploadProblem = (file: File): string | null => {
  const dot = file.name.lastIndexOf(".");
  const extension = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
  if (!ACCEPTED_EXTENSIONS.has(extension)) return "This file type can't be uploaded";
  if (file.size > MAX_UPLOAD_BYTES) return "Larger than the 25 MB limit";
  if (file.size === 0) return "The file is empty";
  return null;
};

// REST responses from files_api.py are plain Flask jsonify(): snake_case, unlike the
// GraphQL layer, which graphene converts to camelCase.
const restFetch = async (path: string, options: RequestInit = {}) => {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
};

// Fetch refuses to let callers set these. The browser sets them itself from the request
// it's actually making, so passing the backend's declared values through would either be
// silently dropped or throw, depending on the runtime.
const UNSAFE_UPLOAD_HEADERS = new Set(["content-length", "host", "connection"]);

export interface RecordRef {
  recordType: RecordType;
  recordId: number;
}

/** Uploads the bytes to storage (S3, or local in dev) and returns the new stored file's id. */
export const uploadStoredFile = async (file: File, record?: RecordRef): Promise<number> => {
  const target = await restFetch("/files/upload-target", {
    method: "POST",
    body: JSON.stringify({
      filename: file.name,
      content_type: file.type || "application/octet-stream",
      byte_size: file.size,
      purpose: "attachment",
      ...(record ? { entity_type: record.recordType, entity_id: record.recordId } : {}),
    }),
  });

  const uploadHeaders = Object.fromEntries(
    Object.entries((target.headers || {}) as Record<string, string>).filter(
      ([key]) => !UNSAFE_UPLOAD_HEADERS.has(key.toLowerCase()),
    ),
  );
  // Local storage targets loop back through the Flask app and need the session
  // cookie; S3 presigned URLs are a different origin and must not carry it.
  const isSameOrigin = String(target.upload_url).startsWith(API_URL);
  const putResponse = await fetch(target.upload_url, {
    method: target.method || "PUT",
    headers: uploadHeaders,
    body: file,
    credentials: isSameOrigin ? "include" : "omit",
  });
  if (!putResponse.ok) throw new Error(`Upload failed (${putResponse.status})`);

  await restFetch(`/files/${target.file_id}/complete`, { method: "POST" });
  return Number(target.file_id);
};

export interface FileUrl {
  url: string;
  /** False when the file can't be shown in the page and the link downloads it instead. */
  inline: boolean;
}

/** A short-lived link to the file. With `inline`, PDFs and PNG/JPEG images open in the browser instead of downloading. */
export const getStoredFileUrl = async (fileId: number, options: { inline?: boolean } = {}): Promise<FileUrl> => {
  const query = options.inline ? "?disposition=inline" : "";
  const result = await restFetch(`/files/${fileId}/download-url${query}`, { method: "GET" });
  return { url: result.download_url as string, inline: Boolean(result.inline) };
};

export const downloadStoredFile = async (fileId: number) => {
  const { url } = await getStoredFileUrl(fileId);
  window.open(url, "_blank", "noopener,noreferrer");
};

/** Removes the file from storage and from every record it's linked to. */
export const deleteStoredFile = async (fileId: number) => {
  await restFetch(`/files/${fileId}`, { method: "DELETE" });
};

export interface LinkFields {
  label?: string | null;
  documentKind?: string | null;
}

export const attachStoredFile = async (fileId: number, record: RecordRef, fields: LinkFields = {}) => {
  const result = await executeGraphQL(ATTACH_FILE_MUTATION, {
    fileId,
    entityType: record.recordType,
    entityId: record.recordId,
    label: fields.label?.trim() || null,
    documentKind: fields.documentKind || null,
  });
  return result.attachFile.fileAttachment;
};

export const detachAttachment = async (attachmentId: string) => {
  await executeGraphQL(DETACH_FILE_MUTATION, { attachmentId: Number(attachmentId) });
};

/** Changes only the fields passed; pass null to clear one. */
export const updateAttachment = async (attachmentId: string, fields: LinkFields) => {
  const variables: Record<string, unknown> = { attachmentId: Number(attachmentId) };
  if (fields.label !== undefined) variables.label = fields.label?.trim() || null;
  if (fields.documentKind !== undefined) variables.documentKind = fields.documentKind || null;
  await executeGraphQL(UPDATE_FILE_ATTACHMENT_MUTATION, variables);
};

export const formatBytes = (bytes: number | null | undefined) => {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

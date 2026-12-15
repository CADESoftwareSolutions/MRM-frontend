import { useCallback, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { executeGraphQL } from "../lib/api";
import { FETCH_FILE_ATTACHMENTS } from "../graphql/Files";
import {
  LinkFields,
  attachStoredFile,
  detachAttachment,
  downloadStoredFile,
  updateAttachment,
  uploadStoredFile,
} from "../lib/fileStorage";
import { DOCUMENTS_QUERY_KEY, FILE_ATTACHMENTS_QUERY_KEY, utcIso } from "./useDocuments";
import type { RecordType } from "@/types/documents";

// Matches files_api.py ENTITY_MODELS / graphql_file_mutations.py ENTITY_MODELS
export type FileEntityType = RecordType;

export interface FileAttachmentEntry {
  id: string;
  label: string | null;
  documentKind: string | null;
  createdAt: string;
  fileId: number;
  originalFilename: string;
  byteSize: number | null;
  contentType: string | null;
  status: string;
}

interface UseFileUploadProps {
  entityType: FileEntityType;
  entityId?: number | null;
}

interface RawFileAttachment {
  id: number | string;
  label?: string | null;
  documentKind?: string | null;
  createdAt?: string | null;
  storedFile?: {
    id: number | string;
    originalFilename?: string | null;
    byteSize?: number | null;
    contentType?: string | null;
    status?: string | null;
  } | null;
}

const transformAttachment = (row: RawFileAttachment): FileAttachmentEntry => ({
  id: String(row.id),
  label: row.label ?? null,
  documentKind: row.documentKind ?? null,
  createdAt: row.createdAt ? utcIso(row.createdAt) : "",
  fileId: Number(row.storedFile?.id),
  originalFilename: row.storedFile?.originalFilename || "",
  byteSize: row.storedFile?.byteSize ?? null,
  contentType: row.storedFile?.contentType ?? null,
  status: row.storedFile?.status || "",
});

/** One record's documents. Every upload is also listed on the Documents page. */
export const useFileUpload = ({ entityType, entityId }: UseFileUploadProps) => {
  const queryClient = useQueryClient();
  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const queryKey = [...FILE_ATTACHMENTS_QUERY_KEY, entityType, entityId];

  const { data: attachments = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const result = await executeGraphQL(FETCH_FILE_ATTACHMENTS, { entityType, entityId });
      return ((result.fileAttachments || []) as RawFileAttachment[]).map(transformAttachment);
    },
    enabled: entityId != null,
  });

  // Documents page links can change this record's list too, so both sides refresh together.
  const refresh = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [...FILE_ATTACHMENTS_QUERY_KEY, entityType, entityId] }),
        queryClient.invalidateQueries({ queryKey: DOCUMENTS_QUERY_KEY }),
      ]),
    [queryClient, entityType, entityId],
  );

  const uploadFile = useCallback(
    async (file: File, fields: LinkFields = {}) => {
      if (entityId == null) {
        throw new Error("Save the record before attaching documents");
      }
      setUploadingCount((c) => c + 1);
      setUploadError(null);
      try {
        const record = { recordType: entityType, recordId: entityId };
        const fileId = await uploadStoredFile(file, record);
        const attachment = await attachStoredFile(fileId, record, fields);
        await refresh();
        return transformAttachment(attachment);
      } catch (err) {
        setUploadError(`${file.name}: ${(err as Error).message}`);
        throw err;
      } finally {
        setUploadingCount((c) => c - 1);
      }
    },
    [entityType, entityId, refresh],
  );

  const detachFile = useCallback(
    async (attachmentId: string) => {
      await detachAttachment(attachmentId);
      await refresh();
    },
    [refresh],
  );

  const updateFile = useCallback(
    async (attachmentId: string, fields: LinkFields) => {
      await updateAttachment(attachmentId, fields);
      await refresh();
    },
    [refresh],
  );

  return {
    attachments,
    loading: isLoading,
    uploading: uploadingCount > 0,
    uploadError,
    setUploadError,
    clearUploadError: () => setUploadError(null),
    uploadFile,
    detachFile,
    updateFile,
    downloadFile: downloadStoredFile,
  };
};

export default useFileUpload;

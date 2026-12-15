/** The record types a file can be linked to. Matches ENTITY_MODELS in the backend's files_api.py. */
export type RecordType = "lease" | "title_document" | "well" | "party";

/** One link between a stored file and a record (a backend FileAttachment). Kind and label live here, not on the file. */
export interface DocumentLink {
  attachmentId: string;
  recordType: RecordType;
  recordId: number;
  label: string | null;
  documentKind: string | null;
  linkedAt: string;
}

/** What the backend's check-stub reader found (IngestJob.result_summary), for revenue_check_ingest files. */
export interface CheckStubRead {
  status: "queued" | "processing" | "succeeded" | "failed" | string;
  errorMessage: string | null;
  checkNumber: string | null;
  checkDate: string | null;
  checkAmount: string | null;
  operator: string | null;
  owner: string | null;
  propertyCount: number | null;
  pageCount: number | null;
}

/** A stored file: the reference to the object in S3 (or local storage in dev), plus its links. */
export interface DocumentFile {
  id: number;
  filename: string;
  contentType: string | null;
  byteSize: number | null;
  /** "attachment" for record documents, "revenue_check_ingest" for check stubs. */
  purpose: string;
  storageBackend: string;
  uploadedAt: string;
  uploadedBy: string | null;
  links: DocumentLink[];
  checkStub: CheckStubRead | null;
}

export interface RecordFact {
  label: string;
  value: string;
}

/** The basic info shown for a linked record. Which facts appear depends on the record type. */
export interface RecordSummary {
  recordType: RecordType;
  id: number;
  title: string;
  /** A short line for the table, e.g. "Eff. 03/01/2021 · Reeves, TX · 160 ac". */
  oneLine: string;
  facts: RecordFact[];
}

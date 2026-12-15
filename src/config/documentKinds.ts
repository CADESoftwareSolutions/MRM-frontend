import type { RecordType } from "@/types/documents";

export interface RecordTypeInfo {
  label: string;
  plural: string;
  /** The record's page; `?id=` opens one record. */
  route: string;
}

export const RECORD_TYPES: Record<RecordType, RecordTypeInfo> = {
  lease: { label: "Lease", plural: "Leases", route: "/Dashboard/leases" },
  title_document: { label: "Deed", plural: "Deeds", route: "/Dashboard/deeds" },
  well: { label: "Well", plural: "Wells", route: "/Dashboard/wells" },
  party: { label: "Contact", plural: "Contacts", route: "/Dashboard/contacts" },
};

export const RECORD_TYPE_ORDER: RecordType[] = ["lease", "title_document", "well", "party"];

export const recordRoute = (recordType: RecordType, id: number | string) =>
  `${RECORD_TYPES[recordType].route}?id=${encodeURIComponent(String(id))}`;

export interface DocumentKind {
  /** Saved in file_attachment.document_kind (max 50 characters). Never rename one that's in use. */
  value: string;
  label: string;
  /** The record types whose pickers offer this kind. */
  recordTypes: RecordType[];
}

const ALL_RECORD_TYPES: RecordType[] = [...RECORD_TYPE_ORDER];

/** Add a kind here and every picker for its record types offers it. Order is the order pickers show. */
export const DOCUMENT_KINDS: DocumentKind[] = [
  { value: "oil_gas_lease", label: "Oil & Gas Lease", recordTypes: ["lease"] },
  { value: "memorandum_of_lease", label: "Memorandum of Lease", recordTypes: ["lease"] },
  { value: "lease_amendment", label: "Amendment / Ratification", recordTypes: ["lease"] },
  { value: "lease_extension", label: "Extension / Renewal", recordTypes: ["lease"] },
  { value: "lease_release", label: "Release", recordTypes: ["lease"] },
  { value: "mineral_deed", label: "Mineral Deed", recordTypes: ["title_document"] },
  { value: "royalty_deed", label: "Royalty Deed", recordTypes: ["title_document"] },
  { value: "warranty_deed", label: "Warranty Deed", recordTypes: ["title_document"] },
  { value: "quitclaim_deed", label: "Quitclaim Deed", recordTypes: ["title_document"] },
  { value: "assignment", label: "Assignment", recordTypes: ["lease", "title_document"] },
  { value: "affidavit_of_heirship", label: "Affidavit of Heirship", recordTypes: ["title_document", "party"] },
  { value: "probate", label: "Probate / Will", recordTypes: ["title_document", "party"] },
  { value: "title_opinion", label: "Title Opinion", recordTypes: ["lease", "title_document", "well"] },
  { value: "plat", label: "Plat / Survey", recordTypes: ["lease", "title_document", "well"] },
  { value: "pooling_agreement", label: "Pooling / Unit Designation", recordTypes: ["lease", "well"] },
  { value: "division_order", label: "Division Order", recordTypes: ["well", "party"] },
  { value: "drilling_permit", label: "Drilling Permit", recordTypes: ["well"] },
  { value: "completion_report", label: "Completion Report", recordTypes: ["well"] },
  { value: "production_report", label: "Production Report", recordTypes: ["well"] },
  { value: "jib_statement", label: "JIB Statement", recordTypes: ["well"] },
  { value: "w9", label: "W-9", recordTypes: ["party"] },
  { value: "power_of_attorney", label: "Power of Attorney", recordTypes: ["party"] },
  { value: "agreement", label: "Agreement / Contract", recordTypes: ["lease", "well", "party"] },
  { value: "correspondence", label: "Correspondence", recordTypes: ALL_RECORD_TYPES },
  { value: "other", label: "Other", recordTypes: ALL_RECORD_TYPES },
];

/** Check stubs aren't linked to a record, so their kind comes from the file's purpose instead. */
export const CHECK_STUB_KIND_LABEL = "Check Stub";
export const CHECK_STUB_PURPOSE = "revenue_check_ingest";

const KIND_LABELS = new Map(DOCUMENT_KINDS.map((kind) => [kind.value, kind.label]));

export const kindsForRecordType = (recordType: RecordType) =>
  DOCUMENT_KINDS.filter((kind) => kind.recordTypes.includes(recordType));

/** Unknown values (saved before a kind was renamed, or by another client) show as saved. */
export const documentKindLabel = (value: string | null | undefined) =>
  value ? KIND_LABELS.get(value) ?? value : "";

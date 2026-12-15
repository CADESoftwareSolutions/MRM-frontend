import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { executeGraphQL } from "../lib/api";
import { FETCH_DOCUMENT_LIBRARY, FETCH_DOCUMENT_RECORDS } from "../graphql/Documents";
import {
  RecordRef,
  LinkFields,
  attachStoredFile,
  deleteStoredFile,
  detachAttachment,
  updateAttachment,
  uploadStoredFile,
} from "../lib/fileStorage";
import type { CheckStubRead, DocumentFile, RecordFact, RecordSummary, RecordType } from "@/types/documents";

/** Prefix for the Documents page's queries. Record Documents tabs use ["fileAttachments", …]. */
export const DOCUMENTS_QUERY_KEY = ["documents"] as const;
const LIBRARY_QUERY_KEY = [...DOCUMENTS_QUERY_KEY, "library"] as const;
const RECORDS_QUERY_KEY = [...DOCUMENTS_QUERY_KEY, "records"] as const;
export const FILE_ATTACHMENTS_QUERY_KEY = ["fileAttachments"] as const;

export const recordKey = (recordType: RecordType, id: number | string) => `${recordType}:${id}`;

// The backend sends UTC with no zone and microseconds ("2026-11-19T17:02:11.531207"); Date would
// read that as local time, and some browsers reject more than three fraction digits.
export const utcIso = (value: string) => {
  const trimmed = value.replace(/(\.\d{3})\d+/, "$1");
  return /(Z|[+-]\d\d:?\d\d)$/i.test(trimmed) ? trimmed : `${trimmed}Z`;
};

/** "2026-03-01" → "03/01/2026". Anything else is shown as given. */
export const formatDay = (value: string | null | undefined) => {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? `${match[2]}/${match[3]}/${match[1]}` : value;
};

const text = (value: unknown) => (value == null ? "" : String(value).trim());

type Id = number | string;
type Maybe<T> = T | null | undefined;

// The rows as FETCH_DOCUMENT_LIBRARY and FETCH_DOCUMENT_RECORDS return them.
interface RawIngestJob {
  id: Id;
  status: string;
  errorMessage?: Maybe<string>;
  /** graphene's JSONString: a JSON string. */
  resultSummary?: unknown;
}

interface RawStoredFile {
  id: Id;
  purpose: string;
  originalFilename?: Maybe<string>;
  contentType?: Maybe<string>;
  byteSize?: Maybe<number>;
  storageBackend: string;
  createdAt: string;
  createdBy?: Maybe<{ username?: Maybe<string> }>;
  attachments?: Maybe<
    { id: Id; entityType: string; entityId: Id; label?: Maybe<string>; documentKind?: Maybe<string>; createdAt: string }[]
  >;
  ingestJobs?: Maybe<RawIngestJob[]>;
}

interface RawRecordation {
  book?: Maybe<string>;
  volume?: Maybe<string>;
  page?: Maybe<string>;
  instrumentNumber?: Maybe<string>;
  recordingDate?: Maybe<string>;
}

interface RawLease {
  id: Id;
  lessor?: Maybe<string>;
  lessee?: Maybe<string>;
  leaseType?: Maybe<string>;
  status?: Maybe<string>;
  effectiveDate?: Maybe<string>;
  primaryTermEndDate?: Maybe<string>;
  stateCode?: Maybe<string>;
  countyName?: Maybe<string>;
  acres?: Maybe<number | string>;
  royaltyFractionNumerator?: Maybe<number>;
  royaltyFractionDenominator?: Maybe<number>;
  royaltyPercent?: Maybe<number | string>;
  recordations?: Maybe<RawRecordation[]>;
}

interface RawDeed {
  id: Id;
  documentType?: Maybe<string>;
  interestType?: Maybe<string>;
  effectiveDate?: Maybe<string>;
  stateCode?: Maybe<string>;
  countyName?: Maybe<string>;
  acres?: Maybe<number | string>;
  conveyanceParties?: Maybe<{ role: string; name?: Maybe<string>; sortOrder?: Maybe<number> }[]>;
  recordations?: Maybe<RawRecordation[]>;
}

interface RawWell {
  id: Id;
  name?: Maybe<string>;
  leaseName?: Maybe<string>;
  wellNumber?: Maybe<string>;
  apiNumber?: Maybe<string>;
  operatorName?: Maybe<string>;
  fieldName?: Maybe<string>;
  stateCode?: Maybe<string>;
  countyName?: Maybe<string>;
}

interface RawParty {
  id: Id;
  nameFirst?: Maybe<string>;
  nameLast?: Maybe<string>;
  nameFull?: Maybe<string>;
  partyTypes?: Maybe<Maybe<string>[]>;
  email?: Maybe<string>;
  isActive?: Maybe<boolean>;
}

interface RawRecords {
  leases?: Maybe<RawLease[]>;
  deeds?: Maybe<RawDeed[]>;
  wells?: Maybe<RawWell[]>;
  parties?: Maybe<RawParty[]>;
}

const toCheckStubRead = (job: RawIngestJob): CheckStubRead => {
  let summary: Record<string, unknown> = {};
  try {
    const parsed = typeof job.resultSummary === "string" ? JSON.parse(job.resultSummary) : job.resultSummary;
    // JSONString can arrive double-encoded when the column held a JSON string.
    summary = (typeof parsed === "string" ? JSON.parse(parsed) : parsed) ?? {};
  } catch {
    summary = {};
  }
  const count = (value: unknown) => (value == null || value === "" ? null : Number(value));
  return {
    status: job.status,
    errorMessage: job.errorMessage ?? null,
    checkNumber: text(summary.check_number) || null,
    checkDate: text(summary.check_date) || null,
    checkAmount: text(summary.check_amount) || null,
    operator: text(summary.operator) || null,
    owner: text(summary.owner) || null,
    propertyCount: count(summary.property_count),
    pageCount: count(summary.page_count),
  };
};

const toDocumentFile = (row: RawStoredFile): DocumentFile => {
  const jobs = [...(row.ingestJobs ?? [])].sort((a, b) => Number(b.id) - Number(a.id));
  return {
    id: Number(row.id),
    filename: row.originalFilename || `File ${row.id}`,
    contentType: row.contentType ?? null,
    byteSize: row.byteSize ?? null,
    purpose: row.purpose,
    storageBackend: row.storageBackend,
    uploadedAt: utcIso(row.createdAt),
    uploadedBy: row.createdBy?.username ?? null,
    links: (row.attachments ?? [])
      .map((a) => ({
        attachmentId: String(a.id),
        recordType: a.entityType as RecordType,
        recordId: Number(a.entityId),
        label: a.label ?? null,
        documentKind: a.documentKind ?? null,
        linkedAt: utcIso(a.createdAt),
      }))
      .sort((a, b) => a.linkedAt.localeCompare(b.linkedAt)),
    checkStub: jobs.length ? toCheckStubRead(jobs[0]) : null,
  };
};

// ── Record summaries: the basic info shown next to a document, different per record type ──

const place = (county: unknown, state: unknown) => [text(county), text(state)].filter(Boolean).join(", ");

const acresText = (acres: unknown) =>
  acres == null || acres === "" ? "" : Number(acres).toLocaleString("en-US", { maximumFractionDigits: 4 });

const recordingText = (recordations: Maybe<RawRecordation[]>) => {
  const r = recordations?.[0];
  if (!r) return "";
  return [
    r.book && `Book ${r.book}`,
    r.volume && `Vol ${r.volume}`,
    r.page && `Pg ${r.page}`,
    r.instrumentNumber && `Inst ${r.instrumentNumber}`,
    r.recordingDate && `Rec. ${formatDay(r.recordingDate)}`,
  ]
    .filter(Boolean)
    .join(" · ");
};

const LEASE_STATUS: Record<string, string> = { active: "Active", hbp: "HBP", expired: "Expired", released: "Released" };

const royaltyText = (lease: RawLease) => {
  if (lease.royaltyFractionNumerator && lease.royaltyFractionDenominator) {
    return `${lease.royaltyFractionNumerator}/${lease.royaltyFractionDenominator}`;
  }
  if (lease.royaltyPercent != null && lease.royaltyPercent !== "") {
    return `${(Number(lease.royaltyPercent) * 100).toLocaleString("en-US", { maximumFractionDigits: 4 })}%`;
  }
  return "";
};

const facts = (pairs: [string, string][]): RecordFact[] =>
  pairs.filter(([, value]) => value).map(([label, value]) => ({ label, value }));

const joinLine = (parts: string[]) => parts.filter(Boolean).join(" · ");

const leaseSummary = (lease: RawLease): RecordSummary => {
  const lessor = text(lease.lessor);
  const lessee = text(lease.lessee);
  const location = place(lease.countyName, lease.stateCode);
  const effective = formatDay(lease.effectiveDate);
  const acres = acresText(lease.acres);
  return {
    recordType: "lease",
    id: Number(lease.id),
    title: lessor && lessee ? `${lessor} → ${lessee}` : lessor || lessee || `Lease #${lease.id}`,
    oneLine: joinLine([effective && `Eff. ${effective}`, location, acres && `${acres} ac`]),
    facts: facts([
      ["Lessor", lessor],
      ["Lessee", lessee],
      ["Lease type", text(lease.leaseType)],
      ["Status", LEASE_STATUS[text(lease.status).toLowerCase()] ?? text(lease.status)],
      ["Effective", effective],
      ["Primary term ends", formatDay(lease.primaryTermEndDate)],
      ["Royalty", royaltyText(lease)],
      ["County", location],
      ["Acres", acres],
      ["Recording", recordingText(lease.recordations)],
    ]),
  };
};

const deedSummary = (deed: RawDeed): RecordSummary => {
  const parties = [...(deed.conveyanceParties ?? [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
  );
  const names = (role: string) =>
    parties
      .filter((p) => p.role === role)
      .map((p) => text(p.name))
      .filter(Boolean);
  const grantors = names("grantor");
  const grantees = names("grantee");
  const documentType = text(deed.documentType);
  const location = place(deed.countyName, deed.stateCode);
  const recording = recordingText(deed.recordations);
  return {
    recordType: "title_document",
    id: Number(deed.id),
    title:
      grantors[0] && grantees[0]
        ? `${grantors[0]} → ${grantees[0]}`
        : grantors[0] || grantees[0] || documentType || `Deed #${deed.id}`,
    oneLine: joinLine([documentType, location, recording.split(" · ").slice(0, 2).join(" · ")]),
    facts: facts([
      ["Deed type", documentType],
      ["Interest", text(deed.interestType)],
      [grantors.length > 1 ? "Grantors" : "Grantor", grantors.join("; ")],
      [grantees.length > 1 ? "Grantees" : "Grantee", grantees.join("; ")],
      ["Effective", formatDay(deed.effectiveDate)],
      ["County", location],
      ["Acres", acresText(deed.acres)],
      ["Recording", recording],
    ]),
  };
};

const wellSummary = (well: RawWell): RecordSummary => {
  const leaseAndNumber = [text(well.leaseName), text(well.wellNumber)].filter(Boolean).join(" ");
  const api = text(well.apiNumber);
  const operator = text(well.operatorName);
  const location = place(well.countyName, well.stateCode);
  return {
    recordType: "well",
    id: Number(well.id),
    title: text(well.name) || leaseAndNumber || `Well #${well.id}`,
    oneLine: joinLine([api && `API ${api}`, operator, location]),
    facts: facts([
      ["API #", api],
      ["Operator", operator],
      ["Lease name", text(well.leaseName)],
      ["Well #", text(well.wellNumber)],
      ["Field", text(well.fieldName)],
      ["County", location],
    ]),
  };
};

const partySummary = (party: RawParty): RecordSummary => {
  // Contacts stores Name Line 1 in nameFirst, so nameFull is only the fallback (as in useContactOptions).
  const name = [text(party.nameFirst), text(party.nameLast)].filter(Boolean).join(" ") || text(party.nameFull);
  const types = (party.partyTypes ?? []).filter(Boolean).join(", ");
  const email = text(party.email);
  return {
    recordType: "party",
    id: Number(party.id),
    title: name || `Contact #${party.id}`,
    oneLine: joinLine([types, email]),
    facts: facts([
      ["Classification", types],
      ["Email", email],
      ["Status", party.isActive === false ? "Inactive" : "Active"],
    ]),
  };
};

const formatMoney = (value: string | null) => {
  if (!value) return "";
  const amount = Number(value);
  return Number.isFinite(amount)
    ? amount.toLocaleString("en-US", { style: "currency", currency: "USD" })
    : value;
};

/** The check-stub reader's results as facts. Empty until the read succeeds. */
export const checkStubFacts = (stub: CheckStubRead): RecordFact[] =>
  facts([
    ["Check #", stub.checkNumber ?? ""],
    ["Check date", formatDay(stub.checkDate)],
    ["Amount", formatMoney(stub.checkAmount)],
    ["Operator", stub.operator ?? ""],
    ["Owner", stub.owner ?? ""],
    ["Properties", stub.propertyCount == null ? "" : String(stub.propertyCount)],
    ["Pages", stub.pageCount == null ? "" : String(stub.pageCount)],
  ]);

export const checkStubOneLine = (stub: CheckStubRead | null) => {
  if (!stub) return "Not read yet";
  if (stub.status === "failed") return "Couldn't read this stub";
  if (stub.status !== "succeeded") return "Reading…";
  return joinLine([
    stub.checkNumber ? `#${stub.checkNumber}` : "",
    formatMoney(stub.checkAmount),
    formatDay(stub.checkDate),
  ]);
};

export type RecordDirectory = Record<RecordType, RecordSummary[]>;

const EMPTY_DIRECTORY: RecordDirectory = { lease: [], title_document: [], well: [], party: [] };

const byTitle = (a: RecordSummary, b: RecordSummary) => a.title.localeCompare(b.title);

// ── Hooks ──

/** Every ready stored file for the account, newest first. */
export const useDocumentLibrary = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: LIBRARY_QUERY_KEY,
    queryFn: async (): Promise<DocumentFile[]> => {
      const result = await executeGraphQL(FETCH_DOCUMENT_LIBRARY);
      return ((result?.storedFiles ?? []) as RawStoredFile[])
        .map(toDocumentFile)
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    },
    // Uploads happen on other pages too, so coming back here always checks for new ones.
    refetchOnMount: "always",
  });
  return {
    files: data ?? [],
    loading: isLoading,
    error: error ? (error as Error).message : null,
    reload: () => void refetch(),
  };
};

/** Every lease, deed, well and contact, summarized: names links in the table and fills the record picker. */
export const useDocumentRecords = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: RECORDS_QUERY_KEY,
    queryFn: async (): Promise<RecordDirectory> => {
      const result: RawRecords = await executeGraphQL(FETCH_DOCUMENT_RECORDS);
      return {
        lease: (result?.leases ?? []).map(leaseSummary).sort(byTitle),
        title_document: (result?.deeds ?? []).map(deedSummary).sort(byTitle),
        well: (result?.wells ?? []).map(wellSummary).sort(byTitle),
        party: (result?.parties ?? []).map(partySummary).sort(byTitle),
      };
    },
    refetchOnMount: "always",
  });
  const directory = data ?? EMPTY_DIRECTORY;
  const byKey = useMemo(() => {
    const map = new Map<string, RecordSummary>();
    (Object.values(directory) as RecordSummary[][]).forEach((list) =>
      list.forEach((summary) => map.set(recordKey(summary.recordType, summary.id), summary)),
    );
    return map;
  }, [directory]);
  return {
    directory,
    byKey,
    loaded: Boolean(data),
    loading: isLoading,
    error: error ? (error as Error).message : null,
    reload: () => void refetch(),
  };
};

/** File changes, each followed by a refresh of the Documents page and every record's Documents tab. */
export const useDocumentActions = () => {
  const queryClient = useQueryClient();
  const refresh = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: DOCUMENTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: FILE_ATTACHMENTS_QUERY_KEY }),
      ]),
    [queryClient],
  );

  /** Uploads one file and links it if a record is given. Doesn't refresh: call `refresh` after a batch. */
  const uploadOne = useCallback(async (file: File, record?: RecordRef, fields: LinkFields = {}) => {
    const fileId = await uploadStoredFile(file, record);
    if (record) await attachStoredFile(fileId, record, fields);
    return fileId;
  }, []);

  const link = useCallback(
    async (fileId: number, record: RecordRef, fields: LinkFields = {}) => {
      await attachStoredFile(fileId, record, fields);
      await refresh();
    },
    [refresh],
  );

  const unlink = useCallback(
    async (attachmentId: string) => {
      await detachAttachment(attachmentId);
      await refresh();
    },
    [refresh],
  );

  const updateLink = useCallback(
    async (attachmentId: string, fields: LinkFields) => {
      await updateAttachment(attachmentId, fields);
      await refresh();
    },
    [refresh],
  );

  const deleteFile = useCallback(
    async (fileId: number) => {
      await deleteStoredFile(fileId);
      await refresh();
    },
    [refresh],
  );

  return { uploadOne, link, unlink, updateLink, deleteFile, refresh };
};

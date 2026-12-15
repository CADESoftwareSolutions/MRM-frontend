import { field, ModuleConfig, locationFields } from "./contactsConfig";

export const deedsConfig: ModuleConfig = {
  name: "deeds",
  title: "Deeds",
  itemName: "Deed",
  tabs: [
    { id: "details", label: "Deed Details" },
    { id: "legal", label: "Legal Descriptions" },
    { id: "crossReferences", label: "Cross-References" },
    { id: "documents", label: "Documents" },
  ],
  // blockNo/section/addedOn are list-only values derived in useDeeds.ts's transformDeed, and
  // grantor/grantee there join every party of that role.
  listFields: [
    "stateCode",
    "countyName",
    "blockNo",
    "section",
    "grantor",
    "grantee",
    "documentType",
    "addedOn",
  ],
  listLabels: {
    stateCode: "State",
    countyName: "County",
    blockNo: "Block",
    section: "Section",
    grantor: "Grantor",
    grantee: "Grantee",
    documentType: "Doc Type",
    addedOn: "Added On",
  },
  listColumnsVersion: 3,
  fields: [
    // ========== DEED DETAILS TAB — identification ==========
    // A 6-column grid: Deed #, Tract #, State, County and Acquisition + Cost on the first row,
    // then Effective Date, Type of Deed and Interest Type.
    // Deed # is the BE-assigned id, shown read-only and never written back. Empty until saved.
    {
      id: "id",
      label: "Deed #",
      type: "readonly" as const,
      tab: "details",
      section: "identification",
      gridColumn: "span 1" as const,
      sectionColumns: 6,
    },

    // The Tract #s linked on the Legal Descriptions tab (LinkedTractNumbers in Deeds/index.tsx).
    {
      id: "tractNumbers",
      label: "Tract #",
      type: "custom" as const,
      tab: "details",
      section: "identification",
      gridColumn: "span 1" as const,
    },

    ...locationFields("identification", { tab: "details" }),

    // Acquisition select + Cost ($), both rendered by AcquisitionPickerField. Cost is this deed's
    // allocated share, stored on the deed↔acquisition link (allocatedCost), not on the deed itself.
    {
      id: "acquisition",
      label: "Acquisition",
      type: "custom" as const,
      tab: "details",
      section: "identification",
      gridColumn: "span 2" as const,
    },

    {
      id: "effectiveDate",
      label: "Effective Date",
      type: "date",
      tab: "details",
      section: "identification",
      gridColumn: "span 2",
    },

    field.select(
      "documentType",
      "Type of Deed",
      [
        "Mineral",
        "Royalty",
        "Mineral and Royalty",
        "QuitClaim",
        "Warranty",
        "Surface",
        "General Warranty",
        "Special Warranty",
      ],
      {
        required: true,
        tab: "details",
        section: "identification",
        gridColumn: "span 2",
      },
    ),

    // One per deed, covering every legal description on it.
    field.select(
      "interestType",
      "Interest Type",
      [
        "Mineral",
        "Royalty",
        "Mineral and Royalty",
        "Mineral and Surface",
        "NPRI",
        "Undivided",
        "Surface",
        "Blanchard",
      ],
      {
        required: true,
        tab: "details",
        section: "identification",
        gridColumn: "span 2",
      },
    ),

    // ========== DEED DETAILS TAB — parties and recordation, side by side ==========
    // Both custom (ConveyancePartiesField, DeedRecordationField) and each draws its own heading.
    // Grantor/Grantee being required is checked in Deeds/index.tsx, since Form doesn't validate
    // custom fields.
    {
      id: "parties",
      label: "Parties",
      type: "custom" as const,
      tab: "details",
      section: "parties-recordation",
      layoutColumn: "left",
      hideSectionHeader: true,
    },

    {
      id: "recordation",
      label: "Recordation",
      type: "custom" as const,
      tab: "details",
      section: "parties-recordation",
      layoutColumn: "right",
      gridColumn: "span 2" as const,
    },

    // ========== DEED DETAILS TAB — legal descriptions (read-only) ==========
    // LegalDescriptionsSummary; adding and editing happen on the Legal Descriptions tab.
    {
      id: "legalSummary",
      label: "Legal Descriptions",
      type: "custom" as const,
      tab: "details",
      section: "legal-descriptions",
      gridColumn: "span 2" as const,
      hideSectionHeader: true,
    },

    // ========== DEED DETAILS TAB — remarks ==========
    field.textarea("reservations", "Reservations/Burdens", {
      tab: "details",
      section: "remarks",
      gridColumn: "span 1",
      rows: 3,
      textareaMinHeight: 72,
      hideSectionHeader: true,
    }),

    field.textarea("notes", "Comments", {
      tab: "details",
      section: "remarks",
      gridColumn: "span 1",
      rows: 3,
      textareaMinHeight: 72,
    }),

    // ========== LEGAL DESCRIPTIONS TAB ==========
    {
      id: "tracts",
      label: "Legal Descriptions",
      type: "custom" as const,
      tab: "legal",
      section: "default",
      gridColumn: "span 2" as const,
    },

    // ========== CROSS-REFERENCES TAB ==========
    {
      id: "crossReferences",
      label: "Cross-References",
      type: "custom" as const,
      tab: "crossReferences",
      section: "default",
      gridColumn: "span 2" as const,
    },

    // ========== DOCUMENTS TAB ==========
    {
      id: "attachments",
      label: "Attachments",
      type: "custom" as const,
      tab: "documents",
      section: "default",
      gridColumn: "span 2" as const,
    },
  ],
};

export default deedsConfig;

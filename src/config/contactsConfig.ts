export type FieldType =
  | "text"
  | "select"
  | "boolean"
  | "multi-select"
  | "multi-badge"
  | "textarea"
  | "number"
  | "email"
  | "phone"
  | "date"
  | "county-combobox"
  | "combobox"
  | "custom"
  | "readonly";

export interface FieldConfig {
  id: string;
  label: string;
  type: FieldType;
  required?: boolean;
  tab: "basic" | "tax" | "vendor" | string;
  section?: string;
  options?: string[] | { value: string; label: string }[];
  placeholder?: string;
  rows?: number;
  /** Overrides the shared textarea's default 100px min-height (px). Opt-in — omit to keep current sizing. */
  textareaMinHeight?: number;
  gridColumn?: "span 1" | "span 2" | "span 3" | "span 6";
  /** Opt a section into a denser 3- or 6-column layout (default is 2, or 3 automatically when every field in the section is type "boolean"). 6 is for sections mixing 2-, 3-, and 1-wide rows (e.g. tractsConfig's legal-description section) — every field's gridColumn is then expressed out of 6 (span 2/3/6) so rows of 2 or 3 fields coexist in one grid. */
  sectionColumns?: 3 | 6;
  defaultValue?: any;
  dependsOn?: string; // Show field only if another field has certain value
  dependsOnValue?: any;
  helpText?: string;
  /** GraphQL variable name. When set, this field's value is included in the mutation payload. */
  graphqlKey?: string;
  /** Transform the form value before sending to GraphQL. */
  toGraphQL?: (value: any) => any;
  /** Transform the GraphQL value back into the form value when loading. */
  fromGraphQL?: (value: any) => any;
  /** For multi-badge: clicking a badge replaces the selection instead of toggling. */
  singleSelect?: boolean;
  /** For county-combobox: state field id used to choose the county option set. */
  countyStateField?: string;
  /** For county-combobox: show the picked county with its FIPS code ("389 - Reeves County") while the field isn't being edited. */
  showCountyCode?: boolean;
  /** Opt-in: splits the section into independent left/right columns instead of the normal auto-flow grid. Every field in the section must set this for the split to apply. */
  layoutColumn?: "left" | "right";
  /** Opt-in: hides the section's uppercase header text (the border-top divider still shows). Set on any field in the section. */
  hideSectionHeader?: boolean;
}

export interface TabConfig {
  id: string;
  label: string;
  icon?: string;
  noOuterSave?: boolean;
}

export interface ModuleConfig {
  name: string;
  title: string;
  itemName?: string; // Singular label used in save button, e.g. "Contact" vs title "Contacts"
  tabs: TabConfig[];
  fields: FieldConfig[];
  listFields: string[]; // Fields to show in list view
  /** List header (and Columns picker) text per listFields id. Ids left out get a label derived from the id. */
  listLabels?: Record<string, string>;
  /** Bump when listFields changes. Each user's saved column choices are kept per version, so ones
   * made against the old columns are dropped and the new defaults show instead. */
  listColumnsVersion?: number;
}

// ============================================================================
// Field Builder Helpers - Makes creating configs less verbose
// ============================================================================

export const field = {
  text: (
    id: string,
    label: string,
    opts: Partial<FieldConfig> = {},
  ): FieldConfig => ({
    id,
    label,
    type: "text",
    tab: "basic",
    gridColumn: "span 1",
    ...opts,
  }),

  email: (
    id: string,
    label: string,
    opts: Partial<FieldConfig> = {},
  ): FieldConfig => ({
    id,
    label,
    type: "email",
    tab: "basic",
    gridColumn: "span 1",
    ...opts,
  }),

  phone: (
    id: string,
    label: string,
    opts: Partial<FieldConfig> = {},
  ): FieldConfig => ({
    id,
    label,
    type: "phone",
    tab: "basic",
    gridColumn: "span 1",
    ...opts,
  }),

  number: (
    id: string,
    label: string,
    opts: Partial<FieldConfig> = {},
  ): FieldConfig => ({
    id,
    label,
    type: "number",
    tab: "basic",
    gridColumn: "span 1",
    ...opts,
  }),

  select: (
    id: string,
    label: string,
    options: string[] | { value: string; label: string }[],
    opts: Partial<FieldConfig> = {},
  ): FieldConfig => ({
    id,
    label,
    type: "select",
    options,
    tab: "basic",
    gridColumn: "span 1",
    ...opts,
  }),

  /** Same as select, but the dropdown also accepts free text — pick a listed option or type a new one. */
  combobox: (
    id: string,
    label: string,
    options: string[],
    opts: Partial<FieldConfig> = {},
  ): FieldConfig => ({
    id,
    label,
    type: "combobox",
    options,
    tab: "basic",
    gridColumn: "span 1",
    ...opts,
  }),

  boolean: (
    id: string,
    label: string,
    opts: Partial<FieldConfig> = {},
  ): FieldConfig => ({
    id,
    label,
    type: "boolean",
    options: ["Yes", "No"],
    tab: "basic",
    gridColumn: "span 1",
    toGraphQL: (value: string) => {
      if (value === "Yes") return true;
      if (value === "No") return false;
      return undefined;
    },
    fromGraphQL: (value: boolean | null | undefined) => {
      if (value === true) return "Yes";
      if (value === false) return "No";
      return "";
    },
    ...opts,
  }),

  multiSelect: (
    id: string,
    label: string,
    options: string[],
    opts: Partial<FieldConfig> = {},
  ): FieldConfig => ({
    id,
    label,
    type: "multi-select",
    options,
    tab: "basic",
    gridColumn: "span 1",
    ...opts,
  }),

  multiBadge: (
    id: string,
    label: string,
    options: string[],
    opts: Partial<FieldConfig> = {},
  ): FieldConfig => ({
    id,
    label,
    type: "multi-badge",
    options,
    tab: "basic",
    gridColumn: "span 1",
    ...opts,
  }),

  textarea: (
    id: string,
    label: string,
    opts: Partial<FieldConfig> = {},
  ): FieldConfig => ({
    id,
    label,
    type: "textarea",
    tab: "basic",
    rows: 4,
    gridColumn: "span 2",
    ...opts,
  }),
};

export const STATES = [
  "AL",
  "AK",
  "AZ",
  "AR",
  "CA",
  "CO",
  "CT",
  "DE",
  "FL",
  "GA",
  "HI",
  "ID",
  "IL",
  "IN",
  "IA",
  "KS",
  "KY",
  "LA",
  "ME",
  "MD",
  "MA",
  "MI",
  "MN",
  "MS",
  "MO",
  "MT",
  "NE",
  "NV",
  "NH",
  "NJ",
  "NM",
  "NY",
  "NC",
  "ND",
  "OH",
  "OK",
  "OR",
  "PA",
  "RI",
  "SC",
  "SD",
  "TN",
  "TX",
  "UT",
  "VT",
  "VA",
  "WA",
  "WV",
  "WI",
  "WY",
];

/**
 * State + county field pair for a "location" section — same pattern used by Leases and Deeds.
 * Pairs with `useLocationFieldOptions` (src/hooks/useStateCountyReference.ts) for the state
 * dropdown options, and relies on `stateCountyReference` being passed into <Form> for counties.
 */
export const locationFields = (
  section: string,
  opts: {
    stateId?: string;
    countyId?: string;
    tab?: string;
    required?: boolean;
  } = {},
): FieldConfig[] => {
  const stateId = opts.stateId ?? "stateCode";
  const countyId = opts.countyId ?? "countyName";
  const tab = opts.tab ?? "basic";
  const required = opts.required ?? true;
  return [
    field.select(stateId, "State", STATES, { required, tab, section }),
    {
      id: countyId,
      label: "County",
      type: "county-combobox",
      required,
      tab,
      section,
      gridColumn: "span 1",
      countyStateField: stateId,
      placeholder: "Select county",
      showCountyCode: true,
    },
  ];
};

export const contactsConfig: ModuleConfig = {
  name: "directory",
  title: "Contacts",
  itemName: "Contact",
  tabs: [
    { id: "basic", label: "Name & Address" },
    { id: "tax", label: "Tax Information" },
    { id: "vendor", label: "A/P Vendor Info" },
    { id: "contacts", label: "Internal Contacts", noOuterSave: true },
    { id: "netting", label: "Netting", noOuterSave: true },
    { id: "documents", label: "Documents", noOuterSave: true },
  ],
  listFields: [
    "name",
    "classifications",
    "phone",
    "email",
    "fullAddress",
    "status",
  ],
  fields: [
    field.text("nameLine1", "Name Line 1", {
      required: true,
      section: "default",
      gridColumn: "span 1",
      graphqlKey: "nameFirst",
    }),

    field.text("nameLine2", "Name Line 2", {
      section: "default",
      gridColumn: "span 1",
      graphqlKey: "nameMiddle",
    }),

    field.multiBadge(
      "classifications",
      "Classification Type",
      ["REV", "JIB", "OPERATOR", "PURCHASER", "VENDOR", "EMPLOYEE", "PARTNER"],
      {
        required: true,
        section: "default",
        gridColumn: "span 2",
        defaultValue: [],
        graphqlKey: "partyTypes",
        toGraphQL: (v: string | string[]) => {
          const arr = Array.isArray(v) ? v : [v];
          const filtered = arr.filter(Boolean);
          return filtered.length > 0 ? filtered : undefined;
        },
        fromGraphQL: (v: any) => (Array.isArray(v) ? v.filter(Boolean) : []),
      },
    ),

    {
      id: "addresses",
      label: "Addresses",
      type: "custom",
      tab: "basic",
      section: "contact-details",
      layoutColumn: "left",
    },

    {
      id: "phones",
      label: "Phone Numbers",
      type: "custom" as const,
      tab: "basic",
      section: "contact-details",
      layoutColumn: "right",
      gridColumn: "span 2" as const,
    },

    field.email("email", "Email Address", {
      section: "contact-details",
      layoutColumn: "right",
      gridColumn: "span 2",
      graphqlKey: "email",
    }),

    field.select("status", "Active Status", ["Active", "Inactive"], {
      section: "contact-details",
      layoutColumn: "right",
      defaultValue: "Active",
      graphqlKey: "isActive",
      toGraphQL: (v: string) => v === "Active",
      fromGraphQL: (v: boolean | null | undefined) =>
        v === false ? "Inactive" : "Active",
    }),

    field.boolean("ownerNettingApplies", "Owner Netting Applies", {
      section: "contact-details",
      layoutColumn: "right",
      defaultValue: "No",
    }),

    field.textarea("comments", "Comments", {
      section: "notes",
      hideSectionHeader: true,
      gridColumn: "span 2",
      helpText: "Auto-populate if address was changed or transfer was done",
      graphqlKey: "notes",
    }),

    field.textarea("notificationRecap", "Notification Recap", {
      section: "notes",
      gridColumn: "span 2",
      helpText:
        "Snapshot of items to track: suspense balances, outstanding checks, missing W-9, etc.",
    }),

    field.select(
      "taxClassification",
      "Tax Classification",
      [
        "Individual/Sole Proprietor",
        "C-Corp",
        "S-Corp",
        "Partnership",
        "Trust/Estate",
        "LLC (C-Corp)",
        "LLC (S-Corp)",
        "LLC (Partnership)",
      ],
      {
        tab: "tax",
        section: "tax-basic",
        graphqlKey: "taxInfo.taxClassification",
      },
    ),

    field.text("taxId", "Tax ID", {
      tab: "tax",
      section: "tax-basic",
      placeholder: "SSN or TIN format",
      graphqlKey: "taxInfo.taxId",
    }),

    field.boolean("internalInHouse", "Internal/In House", {
      tab: "tax",
      section: "tax-options",
      graphqlKey: "taxInfo.internalInHouse",
    }),

    field.boolean("federalTaxWithheld", "Federal Tax Withheld", {
      tab: "tax",
      section: "tax-options",
      graphqlKey: "taxInfo.federalTaxWithheld",
    }),

    field.boolean("nonEmployeeComp", "Non-Employee Compensation", {
      tab: "tax",
      section: "tax-options",
      graphqlKey: "taxInfo.nonEmployeeComp",
    }),

    field.boolean("send1099", "Send 1099", {
      tab: "tax",
      section: "tax-options",
      graphqlKey: "taxInfo.send1099",
    }),

    field.boolean("w9OnFile", "W-9 on File", {
      tab: "tax",
      section: "tax-options",
      graphqlKey: "taxInfo.w9OnFile",
    }),

    field.boolean("backupWithholding", "Backup Withholding", {
      tab: "tax",
      section: "tax-options",
      graphqlKey: "taxInfo.backupWithholding",
    }),

    field.boolean("severanceTaxExempt", "Severance Tax Exempt", {
      tab: "tax",
      section: "tax-options",
      graphqlKey: "taxInfo.severanceTaxExempt",
    }),

    field.boolean("otherExempt", "Other Exempt", {
      tab: "tax",
      section: "tax-options",
      graphqlKey: "taxInfo.otherExempt",
    }),

    field.number("minPaymentAmount", "Minimum Payment Amount", {
      tab: "tax",
      section: "payment",
      placeholder: "$0.00",
      gridColumn: "span 2",
      helpText: "Optional per-party minimum payment threshold",
      graphqlKey: "taxInfo.minPaymentAmount",
      toGraphQL: (value: string | number) =>
        value === "" || value === undefined || value === null
          ? undefined
          : Number(value),
    }),

    field.select("pay", "Pay", ["Yes", "No", "Monthly", "Check per entry"], {
      tab: "vendor",
      section: "vendor-options",
      dependsOn: "classifications",
      dependsOnValue: "VENDOR",
      graphqlKey: "vendorInfo.pay",
    }),

    field.select(
      "duplicateInvoiceValidation",
      "Duplicate Invoice Validation",
      ["Validate by Invoice #", "Validate by Invoice Amount"],
      {
        tab: "vendor",
        section: "vendor-options",
        dependsOnValue: "VENDOR",
        dependsOn: "classifications",
        graphqlKey: "vendorInfo.duplicateInvoiceValidation",
      },
    ),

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

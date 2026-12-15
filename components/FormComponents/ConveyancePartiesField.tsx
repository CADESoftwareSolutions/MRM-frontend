import { useMemo } from "react";
import { useAtom } from "jotai";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { themeAtom } from "@/atoms/NavigationAtom";
import { useContactOptions } from "@/hooks/useContactOptions";
import { AddRowButton } from "./AddRowButton";
import { ContactPicker } from "./ContactPicker";
import { FORM_SECTION_HEADING_CLASS } from "./Form";

export type ConveyanceRole = "grantor" | "grantee";

export interface ConveyancePartyRow {
  key: string;
  role: ConveyanceRole;
  /** What the deed saves. The backend keeps the name only, with no link to the contact. */
  name: string;
  interest: string;
  /** The contact picked on this screen. Null for a name loaded from the deed, which is matched
   * back to a contact by name instead. */
  contactId: string | null;
}

export const newConveyancePartyRow = (role: ConveyanceRole): ConveyancePartyRow => ({
  key: `party-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  role,
  name: "",
  interest: "",
  contactId: null,
});

/** Grantors first, then grantees, with a blank row for a role that has none so it's ready to fill. */
export const withBlankRoles = (rows: ConveyancePartyRow[]): ConveyancePartyRow[] =>
  (["grantor", "grantee"] as const).flatMap((role) => {
    const forRole = rows.filter((row) => row.role === role);
    return forRole.length ? forRole : [newConveyancePartyRow(role)];
  });

export const hasNamedParty = (rows: ConveyancePartyRow[], role: ConveyanceRole) =>
  rows.some((row) => row.role === role && row.name.trim());

const normalizeName = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

const ROLES: { role: ConveyanceRole; label: string; interestLabel: string; addLabel: string }[] = [
  { role: "grantor", label: "Grantor", interestLabel: "Interest Conveyed", addLabel: "Add grantor" },
  { role: "grantee", label: "Grantee", interestLabel: "Interest Received", addLabel: "Add grantee" },
];

const ROW_GRID = "grid grid-cols-[minmax(0,1fr)_9rem_2.25rem] items-center gap-x-2";

interface ConveyancePartiesFieldProps {
  value: ConveyancePartyRow[];
  onChange: (rows: ConveyancePartyRow[]) => void;
  /** After a save attempt: flags a role with no named party. */
  showMissing?: boolean;
}

/** A deed's grantors and grantees, each picked from Contacts with its own interest. */
export const ConveyancePartiesField = ({ value, onChange, showMissing = false }: ConveyancePartiesFieldProps) => {
  const [theme] = useAtom(themeAtom);
  const isLight = theme === "light";
  const { options, loading } = useContactOptions();

  // First contact per name wins: options are sorted active-first, so a name shared with an
  // inactive duplicate resolves to the active one.
  const contactIdByName = useMemo(() => {
    const byName = new Map<string, string>();
    options.forEach((option) => {
      const key = normalizeName(option.name);
      if (!byName.has(key)) byName.set(key, option.id);
    });
    return byName;
  }, [options]);

  const update = (key: string, patch: Partial<ConveyancePartyRow>) =>
    onChange(value.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  // A role always keeps one row, so removing its last one just clears it.
  const remove = (row: ConveyancePartyRow) => {
    const sameRole = value.filter((other) => other.role === row.role);
    if (sameRole.length <= 1) update(row.key, { name: "", interest: "", contactId: null });
    else onChange(value.filter((other) => other.key !== row.key));
  };

  const warnText = isLight ? "text-amber-700" : "text-amber-300";

  return (
    <div className="space-y-3">
      <h3 className={FORM_SECTION_HEADING_CLASS}>Parties</h3>

      {ROLES.map(({ role, label, interestLabel, addLabel }) => {
        const rows = value.filter((row) => row.role === role);
        const missing = showMissing && !hasNamedParty(value, role);
        return (
          <div key={role} className="space-y-1.5">
            <div className={ROW_GRID}>
              <Label className="form-field-label font-semibold flex items-center gap-1 text-sm">
                {label}
                <span className="required-mark">*</span>
              </Label>
              <Label className="form-field-label font-semibold text-sm">{interestLabel}</Label>
              <span aria-hidden="true" />
            </div>

            {rows.map((row, index) => {
              const contactId =
                row.contactId ?? (row.name.trim() ? contactIdByName.get(normalizeName(row.name)) ?? null : null);
              const notInContacts = !contactId && Boolean(row.name.trim()) && !loading;
              const isOnlyBlankRow = rows.length === 1 && !row.name.trim() && !row.interest.trim();
              const rowLabel = `${label} ${index + 1}`;
              return (
                <div key={row.key}>
                  <div className={ROW_GRID}>
                    <ContactPicker
                      aria-label={rowLabel}
                      value={contactId}
                      onChange={(id, option) => update(row.key, { contactId: id, name: option.name })}
                      placeholder={row.name || `Select ${label.toLowerCase()}`}
                      invalid={missing}
                    />
                    <Input
                      aria-label={`${rowLabel} ${interestLabel.toLowerCase()}`}
                      value={row.interest}
                      onChange={(event) => update(row.key, { interest: event.target.value })}
                      placeholder="e.g. 1/2"
                      className="bg-white/5 border-purple-300/30 text-white h-9"
                    />
                    <button
                      type="button"
                      onClick={() => remove(row)}
                      disabled={isOnlyBlankRow}
                      aria-label={`Remove ${rowLabel.toLowerCase()}`}
                      title="Remove"
                      className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                        isLight
                          ? "text-red-600 hover:enabled:bg-red-50 hover:enabled:text-red-800"
                          : "text-red-400 hover:enabled:bg-red-500/20 hover:enabled:text-red-200"
                      } cursor-pointer`}
                    >
                      <X className="w-4 h-4" strokeWidth={2.5} />
                    </button>
                  </div>
                  {notInContacts && (
                    <p className={`mt-1 text-xs ${warnText}`}>
                      Saved as &ldquo;{row.name}&rdquo;, which isn&rsquo;t in Contacts. Pick the matching contact.
                    </p>
                  )}
                </div>
              );
            })}

            {missing && <p className="text-red-400 text-xs">Pick at least one {label.toLowerCase()}.</p>}

            <AddRowButton label={addLabel} onClick={() => onChange([...value, newConveyancePartyRow(role)])} />
          </div>
        );
      })}

      <p className="form-help-text text-xs">Enter each interest as a fraction, decimal or percent, e.g. 1/2, 0.5 or 50%.</p>
    </div>
  );
};

export default ConveyancePartiesField;

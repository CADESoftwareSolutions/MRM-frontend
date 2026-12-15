import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import DashboardLayout from "../../../../components/DashboardComponents/DashboardLayout";
import { List } from "../../../../components/FormComponents/List";
import Form, { FormHandle } from "../../../../components/FormComponents/Form";
import { DeleteConfirmModal } from "../../../../components/modals/DeleteConfirmModal";
import { RecordDocumentsTab } from "../../../../components/FormComponents/RecordDocumentsTab";
import { useOpenRecordFromQuery } from "@/hooks/useOpenRecordFromQuery";
import { CrossReferencesTab } from "../../../../components/FormComponents/CrossReferencesTab";
import { TractPickerField, TractPickerFieldHandle, TractLinkEntry } from "../../../../components/FormComponents/TractPickerField";
import { LinkedTractNumbers } from "../../../../components/FormComponents/LinkedTractNumbers";
import {
  AcquisitionPickerField,
  AcquisitionLinkValue,
  DeedAcquisitionLink,
  EMPTY_ACQUISITION_LINK,
  toAcquisitionLinkValue,
} from "../../../../components/FormComponents/AcquisitionPickerField";
import { RecordationEntry, hasRecordationDraftContent } from "../../../../components/FormComponents/MultiRecordationField";
import { DeedRecordationField } from "../../../../components/FormComponents/DeedRecordationField";
import {
  ConveyancePartiesField,
  ConveyancePartyRow,
  hasNamedParty,
  withBlankRoles,
} from "../../../../components/FormComponents/ConveyancePartiesField";
import { LegalDescriptionsSummary } from "../../../../components/FormComponents/LegalDescriptionsSummary";
import deedsConfig from "@/config/deedsConfig";
import { useDeeds } from "@/hooks/useDeeds";
import { useLocationFieldOptions } from "@/hooks/useStateCountyReference";
import { useAtom } from "jotai";
import { userProfileAtom } from "@/atoms/userProfileAtom";
import { pageHeaderAtom } from "@/atoms/NavigationAtom";
import { Button } from "@/components/ui/button";

const Deeds = () => {
  const [userProfile] = useAtom(userProfileAtom);
  const [, setPageHeader] = useAtom(pageHeaderAtom);
  const [tracts, setTractsState] = useState<TractLinkEntry[]>([]);
  const [recordation, setRecordation] = useState<RecordationEntry[]>([]);
  const [parties, setParties] = useState<ConveyancePartyRow[]>(() => withBlankRoles([]));
  const [acquisitionLink, setAcquisitionLink] = useState<AcquisitionLinkValue>(EMPTY_ACQUISITION_LINK);
  const { stateCountyReference, dynamicOptions } = useLocationFieldOptions();

  // Mirror tracts into a ref too: onSave below needs its truly-current value right after an
  // awaited step (the embedded Legal Description's own save), and a plain closure over state
  // would still see the pre-await value there — React hasn't re-rendered yet by then.
  const tractsRef = useRef(tracts);
  const setTracts = (next: TractLinkEntry[]) => {
    tractsRef.current = next;
    setTractsState(next);
  };

  // Deed Details' own live State/County (not just the last-saved value) — tracked via Form's
  // watchFields/onFieldsChange. Legal Descriptions show it read-only rather than keeping their
  // own copy, so a change here is reflected there before the Deed itself is saved.
  const [liveLocation, setLiveLocation] = useState<{ stateCode?: string; countyName?: string }>({});

  const formRef = useRef<FormHandle>(null);
  // Imperative handle onto the Legal Descriptions tab's "New Legal Description" card (whenever
  // it's open) — lets onSave below check/commit it the same way, before the Deed's own save
  // proceeds. Deed Details' summary also uses it to open a card there.
  const tractPickerRef = useRef<TractPickerFieldHandle>(null);
  // Surfaced at the OUTER form level when a legal description card fails validation, or no
  // Grantor/Grantee is picked. The card's own error summary lives inside a `hidden` TabsContent
  // whenever the user isn't on the Legal Descriptions tab, so without this, clicking Save while
  // on another tab would silently do nothing.
  const [blockError, setBlockError] = useState<string | null>(null);
  // Form doesn't validate custom fields, so Parties shows its own missing-role errors once Save
  // has been clicked.
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const resetFormState = (item: Record<string, any> | null) => {
    setTracts(item?._tracts || []);
    setRecordation(item?._recordation || []);
    setParties(withBlankRoles(item?._parties || []));
    setAcquisitionLink(toAcquisitionLinkValue(item?._acquisitionLinks?.[0]));
    setLiveLocation(item ? { stateCode: item.stateCode, countyName: item.countyName } : {});
    setBlockError(null);
    setSubmitAttempted(false);
  };

  const {
    view,
    loading,
    searchTerm,
    stateFilter,
    stateOptions,
    sort,
    selectedItem,
    filteredData,
    availableTracts,
    saveError,
    clearSaveError,
    pendingDeleteItem,
    confirmDelete,
    cancelDelete,
    setSearchTerm,
    setStateFilter,
    handleSortChange,
    handleAdd: _handleAdd,
    handleEdit: _handleEdit,
    handleSave,
    handleDelete,
    handleCancel,
  } = useDeeds({
    config: deedsConfig,
    accountId: userProfile?.account?.id ?? 0,
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [view]);

  useEffect(() => {
    const count = filteredData.length;
    setPageHeader({
      title: "Deeds",
      subtitle: `${count} ${count === 1 ? "deed" : "deeds"}`,
    });
    return () => setPageHeader({});
  }, [filteredData.length]);

  const handleAdd = () => {
    resetFormState(null);
    _handleAdd();
  };

  const handleEdit = (item: any) => {
    resetFormState(item);
    _handleEdit(item);
  };

  // Switching tabs leaves the window scrolled to wherever Deed Details was. Starting from the top
  // gives the Legal Descriptions card's own scroll-into-view somewhere sensible to go from, and is
  // where the add card already is when the deed has no legal descriptions yet.
  const openLegalTab = (then: (picker: TractPickerFieldHandle) => void) => {
    formRef.current?.setActiveTab("legal");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (tractPickerRef.current) then(tractPickerRef.current);
  };

  useOpenRecordFromQuery(filteredData, loading, handleEdit);

  const onSave = async (formData: any) => {
    setBlockError(null);
    if (!hasNamedParty(parties, "grantor") || !hasNamedParty(parties, "grantee")) {
      setBlockError("Pick at least one Grantor and one Grantee on the Deed Details tab.");
      return;
    }
    // If the Legal Descriptions tab's add card is open with anything typed into it,
    // commit it first (same flow its own Save button runs) and wait for that to fully settle
    // before saving the Deed, so an in-progress legal description never gets silently dropped.
    if (tractPickerRef.current?.hasAnyValue()) {
      const outcome = await tractPickerRef.current.trySubmit();
      // "duplicate-pending": the match popup is now open — let the user resolve it there
      // instead of proceeding without the legal description. "error": the mutation (or its
      // validation) failed — surface that at the outer level too, since that tab may not even
      // be the one currently active. Either way, don't save the Deed yet.
      if (outcome === "duplicate-pending") return;
      if (outcome === "error") {
        setBlockError(
          "A Legal Description has an error that needs to be fixed before this Deed can be saved — check the Legal Descriptions tab.",
        );
        return;
      }
    }

    // A recordation's State/County is always the deed's own, so it's stamped on here. The first
    // recordation's inputs are always on screen, so a blank one is just left out.
    const finalRecordation = recordation
      .filter(hasRecordationDraftContent)
      .map((entry) => ({ ...entry, state: formData.stateCode || "", county: formData.countyName || "" }));

    await handleSave(formData, finalRecordation, tractsRef.current, parties, acquisitionLink);
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen px-3 pb-6 pt-20">
        <div className="max-w-[92rem] mx-auto">
          {view === "list" && (
            <div className="flex justify-end mb-4">
              <Button
                onClick={handleAdd}
                className="bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add New Deed
              </Button>
            </div>
          )}

          {view === "list" && (
            <List
              config={deedsConfig}
              data={filteredData}
              loading={loading}
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              onEdit={handleEdit}
              onDelete={handleDelete}
              sort={sort}
              onSortChange={handleSortChange}
              filters={[
                {
                  id: "stateCode",
                  value: stateFilter,
                  onChange: setStateFilter,
                  allLabel: "All states",
                  options: stateOptions,
                },
              ]}
            />
          )}

          {(view === "add" || view === "edit") && (
            <Form
              ref={formRef}
              config={deedsConfig}
              initialData={selectedItem}
              onSave={onSave}
              onSubmitAttempt={() => setSubmitAttempted(true)}
              onCancel={handleCancel}
              mode={view}
              saveError={blockError || saveError}
              onClearSaveError={() => {
                setBlockError(null);
                clearSaveError();
              }}
              dynamicOptions={dynamicOptions}
              stateCountyReference={stateCountyReference}
              watchFields={["stateCode", "countyName"]}
              onFieldsChange={(values) =>
                setLiveLocation({ stateCode: values.stateCode, countyName: values.countyName })
              }
              customContent={{
                tractNumbers: <LinkedTractNumbers tracts={tracts} />,
                acquisition: (
                  <AcquisitionPickerField
                    value={acquisitionLink}
                    onChange={setAcquisitionLink}
                    accountId={userProfile?.account?.id ?? 0}
                    lockedAcquisitionIds={(selectedItem?._acquisitionLinks ?? [])
                      .slice(1)
                      .map((link: DeedAcquisitionLink) => link.acquisitionId)}
                  />
                ),
                tracts: (
                  <TractPickerField
                    ref={tractPickerRef}
                    availableTracts={availableTracts}
                    value={tracts}
                    onChange={setTracts}
                    accountId={userProfile?.account?.id ?? 0}
                    entityType="title_document"
                    entityId={selectedItem?.id ? Number(selectedItem.id) : null}
                    defaultState={liveLocation.stateCode}
                    defaultCounty={liveLocation.countyName}
                    locationTabLabel="Deed Details"
                  />
                ),
                legalSummary: (
                  <LegalDescriptionsSummary
                    entries={tracts}
                    availableTracts={availableTracts}
                    onAdd={() => openLegalTab((picker) => picker.openAdd())}
                    onEdit={(tractId) => openLegalTab((picker) => picker.editTract(tractId))}
                  />
                ),
                parties: (
                  <ConveyancePartiesField value={parties} onChange={setParties} showMissing={submitAttempted} />
                ),
                recordation: <DeedRecordationField value={recordation} onChange={setRecordation} />,
                attachments: (
                  <RecordDocumentsTab
                    entityType="title_document"
                    entityId={selectedItem?.id ? Number(selectedItem.id) : null}
                  />
                ),
                crossReferences: (
                  <CrossReferencesTab
                    entityType="title_document"
                    entityId={selectedItem?.id ? Number(selectedItem.id) : null}
                  />
                ),
              }}
            />
          )}
        </div>
      </div>

      <DeleteConfirmModal
        isOpen={!!pendingDeleteItem}
        itemName={pendingDeleteItem?.grantor || `Deed #${pendingDeleteItem?.id}`}
        itemType="Deed"
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </DashboardLayout>
  );
};

export default Deeds;

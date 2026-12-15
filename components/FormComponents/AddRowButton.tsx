import { useAtomValue } from "jotai";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { themeAtom } from "@/atoms/NavigationAtom";

/** The quiet "+ Add …" link placed under a list of rows, e.g. "Add grantor" on a deed. */
export const AddRowButton = ({ label, onClick }: { label: string; onClick: () => void }) => {
  const isLight = useAtomValue(themeAtom) === "light";
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClick}
      className={`cursor-pointer ${
        isLight
          ? "text-purple-700 hover:bg-purple-50 hover:text-purple-900"
          : "text-purple-300 hover:bg-purple-500/20 hover:text-purple-100"
      }`}
    >
      <Plus className="w-4 h-4" />
      {label}
    </Button>
  );
};

export default AddRowButton;

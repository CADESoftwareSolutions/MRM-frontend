import DashboardLayout from "../../../../components/DashboardComponents/DashboardLayout";
import { DocumentsScreen } from "../../../../components/DocumentComponents/DocumentsScreen";

const Documents = () => (
  <DashboardLayout>
    <div className="min-h-screen px-3 pb-6 pt-20">
      <div className="max-w-[92rem] mx-auto">
        <DocumentsScreen />
      </div>
    </div>
  </DashboardLayout>
);

export default Documents;

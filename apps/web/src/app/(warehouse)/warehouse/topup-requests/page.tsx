import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function TopupRequestsPage() {
  await requirePermissionPage(permissionForRoute("/warehouse/topup-requests"));

  return (
    <>
      <PageHeader title="Top-up Inbox" />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Top-up Inbox"
          note="Permintaan tambahan stok dari sales di lapangan, untuk dipenuhi lewat cargo atau ditolak (§6.3). Modul trip backend baru sampai tahap entity."
          pendingBackend
        />
      </div>
    </>
  );
}

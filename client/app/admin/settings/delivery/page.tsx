import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminDeliveryPolicyResponseSchema } from "@sevenco/shared";
import { AdminWorkspace } from "../../../../components/admin/workspace";
import { AdminUnavailable } from "../../../../components/admin/order-ui";
import { readAdminSession } from "../../../../lib/admin-session";
import { adminLoginPath } from "../../../../lib/admin-path";
import { adminRead } from "../../../../lib/admin-orders";
import { DeliverySettings } from "./settings";

export const metadata: Metadata = { title: "Delivery settings", robots: { index: false } };
export default async function DeliverySettingsPage() {
  const target = adminLoginPath("/admin/settings/delivery");
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(target);
  if (session.status !== "ready") return <AdminUnavailable destination={target} />;
  const policy = await adminRead("delivery-policy", AdminDeliveryPolicyResponseSchema);
  if (policy.status === "signed-out") redirect(target);
  return (
    <AdminWorkspace initial={session.session}>
      <h1 className="mb-3 font-serif text-3xl">Delivery settings</h1>
      <p className="mb-6 text-sm text-secondary">
        One delivery charge applies per order request within Pakistan. Product prices include tax.
      </p>
      <DeliverySettings
        initial={policy.status === "ready" ? policy.data.data : undefined}
        csrfToken={session.session.csrfToken}
      />
    </AdminWorkspace>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountForm } from "@/components/workspace/account-form";
import { BackLink, PageHeading } from "@/components/workspace/primitives";
import { requireSuperAdmin } from "@/lib/backend";

export const metadata: Metadata = { title: "Create organization" };

export default function NewOrganizationPage() {
  return <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading account form…</p>}>
    <NewOrganization />
  </Suspense>;
}

async function NewOrganization() {
  await requireSuperAdmin();
  return (
    <>
      <BackLink href="/organizations">Organizations</BackLink>
      <PageHeading title="Create organization" description="Set up a workspace and the account for its first administrator." />
      <AccountForm role="organization-admin" />
    </>
  );
}

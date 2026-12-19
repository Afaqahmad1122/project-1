import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, PageHeading } from "@/components/workspace/primitives";
import { AccountForm } from "@/components/workspace/account-form";
import { requireOrganizationSession } from "@/lib/backend";

export const metadata: Metadata = { title: "Add team member" };

export default function NewStaffPage() {
  return <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading account form…</p>}><NewStaff /></Suspense>;
}

async function NewStaff() {
  await requireOrganizationSession(true);
  return (
    <>
      <BackLink href="/staff">Team</BackLink>
      <PageHeading title="Add team member" description="Create a staff account with access to appointments." />
      <AccountForm role="staff" />
    </>
  );
}

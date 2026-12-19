import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountForm } from "@/components/workspace/account-form";
import { BackLink, PageHeading } from "@/components/workspace/primitives";
import { requireOrganizationSession } from "@/lib/backend";

export const metadata: Metadata = { title: "Add customer" };

export default function NewUserPage() {
  return <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading account form…</p>}><NewUser /></Suspense>;
}

async function NewUser() {
  await requireOrganizationSession(true);
  return (
    <>
      <BackLink href="/users">Users</BackLink>
      <PageHeading title="Add customer" description="Use the email address associated with the customer’s appointments." />
      <AccountForm role="customer" />
    </>
  );
}

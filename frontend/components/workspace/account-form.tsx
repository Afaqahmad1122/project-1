"use client";

import { useActionState, useState } from "react";
import { UserPlus } from "lucide-react";
import { createCustomer, createOrganization, createStaff } from "@/app/actions/accounts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ButtonLink, Notice } from "./primitives";

const accountForms = {
  staff: { action: createStaff, back: "/staff", email: "staff@example.com", submit: "Create staff account" },
  customer: { action: createCustomer, back: "/users", email: "customer@example.com", submit: "Create customer account" },
  "organization-admin": { action: createOrganization, back: "/organizations", email: "admin@example.com", submit: "Create organization" },
};

export function AccountForm({ role }: { role: keyof typeof accountForms }) {
  const orgAdmin = role === "organization-admin";
  const { action: save, back, email: placeholder, submit } = accountForms[role];
  const [state, action, pending] = useActionState(save, {});
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");

  return (
    <form action={action} className="workspace-panel max-w-xl">
      <div className="space-y-5 p-5 sm:p-7">
        {state.error && <Notice error>{state.error}</Notice>}
        {orgAdmin && (
          <div className="space-y-2">
            <Label htmlFor="organization-name">Organization name</Label>
            <Input id="organization-name" name="name" maxLength={120} value={name} onChange={(event) => setName(event.target.value)}
              required className="workspace-input h-11" />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="account-email">{orgAdmin ? "Administrator email address" : "Email address"}</Label>
          <Input id="account-email" name="email" type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)}
            required placeholder={placeholder} className="workspace-input h-11" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="account-password">{role === "staff" ? "Password" : "Initial password"}</Label>
          <Input id="account-password" name="password" type="password" autoComplete="new-password" minLength={15} maxLength={128}
            required className="workspace-input h-11" aria-describedby="account-password-help" />
          <p id="account-password-help" className="text-xs text-subtle">
            {role === "staff" ? "Use at least 15 characters." : "Use at least 15 characters and share the password privately."}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-7">
        <ButtonLink href={back} variant="outline">Back</ButtonLink>
        <Button type="submit" size="lg" className="workspace-button" disabled={pending}>
          <UserPlus aria-hidden="true" />{pending ? "Creating…" : submit}
        </Button>
      </div>
    </form>
  );
}

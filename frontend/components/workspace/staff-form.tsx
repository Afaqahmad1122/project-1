"use client";

import { useActionState, useState } from "react";
import { UserPlus } from "lucide-react";
import { createStaff } from "@/app/actions/staff";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ButtonLink, Notice } from "./primitives";

export function StaffForm() {
  const [state, action, pending] = useActionState(createStaff, {});
  const [email, setEmail] = useState("");

  return (
    <form action={action} className="workspace-panel max-w-xl">
      <div className="space-y-5 p-5 sm:p-7">
        {state.error && <Notice error>{state.error}</Notice>}
        <div className="space-y-2">
          <Label htmlFor="staff-email">Email address</Label>
          <Input id="staff-email" name="email" type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)}
            required placeholder="staff@example.com" className="workspace-input h-11" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="staff-password">Password</Label>
          <Input id="staff-password" name="password" type="password" autoComplete="new-password" minLength={15} maxLength={128}
            required className="workspace-input h-11" aria-describedby="staff-password-help" />
          <p id="staff-password-help" className="text-xs text-subtle">Use at least 15 characters.</p>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-7">
        <ButtonLink href="/staff" variant="outline">Back</ButtonLink>
        <Button type="submit" size="lg" className="workspace-button" disabled={pending}>
          <UserPlus aria-hidden="true" />{pending ? "Creating…" : "Create staff account"}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useActionState, useState } from "react";
import { createMedicine } from "@/app/actions/medicines";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ButtonLink, Notice } from "./primitives";

export function MedicineForm() {
  const [state, action, pending] = useActionState(createMedicine, {});
  const [name, setName] = useState("");
  const [strength, setStrength] = useState("");
  const [dosageForm, setDosageForm] = useState("");

  return (
    <form action={action} className="workspace-panel max-w-xl">
      <div className="space-y-5 p-5 sm:p-7">
        {state.error && <Notice error>{state.error}</Notice>}
        <div className="space-y-2">
          <Label htmlFor="medicine-name">Medicine name</Label>
          <Input id="medicine-name" name="name" maxLength={120} value={name} onChange={(event) => setName(event.target.value)}
            required className="workspace-input h-11" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="medicine-strength">Strength (optional)</Label>
            <Input id="medicine-strength" name="strength" maxLength={60} value={strength}
              onChange={(event) => setStrength(event.target.value)} className="workspace-input h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="medicine-form">Dosage form (optional)</Label>
            <Input id="medicine-form" name="dosageForm" maxLength={60} value={dosageForm}
              onChange={(event) => setDosageForm(event.target.value)} className="workspace-input h-11" />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-7">
        <ButtonLink href="/medicines" variant="outline">Cancel</ButtonLink>
        <Button type="submit" size="lg" className="workspace-button" disabled={pending}>
          {pending ? "Adding…" : "Add medicine"}
        </Button>
      </div>
    </form>
  );
}

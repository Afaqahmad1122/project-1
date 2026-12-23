"use client";

import { useActionState, useState } from "react";
import { createMedicine, updateMedicine } from "@/app/actions/medicines";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Medicine } from "@/lib/contracts";
import { medicineListQuery, type MedicineListFilters } from "@/lib/medicine-list";
import { ButtonLink, Notice } from "./primitives";

export function MedicineForm({ medicine, filters = {} }: { medicine?: Medicine; filters?: MedicineListFilters }) {
  const save = medicine ? updateMedicine.bind(null, medicine.id, filters) : createMedicine;
  const [state, action, pending] = useActionState(save, {});
  const [name, setName] = useState(medicine?.name ?? "");
  const [strength, setStrength] = useState(medicine?.strength ?? "");
  const [dosageForm, setDosageForm] = useState(medicine?.dosageForm ?? "");
  const query = medicineListQuery(filters);
  const back = query.size ? `/medicines?${query}` : "/medicines";
  const submitLabel = medicine ? "Save changes" : "Add medicine";
  const pendingLabel = medicine ? "Saving…" : "Adding…";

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
        <ButtonLink href={back} variant="outline">Cancel</ButtonLink>
        <Button type="submit" size="lg" className="workspace-button" disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useActionState, useId, useState } from "react";
import { CalendarCheck, Check } from "lucide-react";
import { saveAppointment } from "@/app/actions/appointments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Appointment } from "@/lib/contracts";
import { ButtonLink, Notice } from "./primitives";

export function AppointmentForm({ appointment, idempotencyKey, initialTime = "", initialDuration = "30", minimumTime }: {
  appointment?: Appointment; idempotencyKey?: string; initialTime?: string; initialDuration?: string; minimumTime: string;
}) {
  const save = saveAppointment.bind(null, appointment?.id ?? null, idempotencyKey);
  const [state, action, pending] = useActionState(save, {});
  const formId = useId();
  const [startsAt, setStartsAt] = useState(initialTime);
  const [duration, setDuration] = useState(initialDuration);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const matchingCheck = state.slot === `${startsAt}:${duration}`;

  return (
    <form action={action} className="workspace-panel max-w-[800px]">
      <div className="space-y-5 p-5 sm:p-7">
        {state.error && <Notice error>{state.error}</Notice>}
        {matchingCheck && state.message && <Notice error={!state.available}>{state.message}</Notice>}
        {!appointment && <fieldset className="space-y-4">
          <legend className="mb-2 text-base font-semibold">Customer details</legend>
          <div className="space-y-2">
            <Label htmlFor={`${formId}-customer-name`}>Full name</Label>
            <Input id={`${formId}-customer-name`} name="customerName" required maxLength={120} value={name}
              onChange={(event) => setName(event.target.value)} placeholder="Customer name" className="workspace-input h-11" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${formId}-customer-email`}>Email address</Label>
              <Input id={`${formId}-customer-email`} name="customerEmail" type="email" maxLength={254} value={email}
                onChange={(event) => setEmail(event.target.value)} placeholder="customer@example.com" className="workspace-input h-11" />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-customer-phone`}>Phone number</Label>
              <Input id={`${formId}-customer-phone`} name="customerPhone" type="tel" maxLength={32} value={phone}
                onChange={(event) => setPhone(event.target.value)} placeholder="+92 300 0000000" className="workspace-input h-11" />
            </div>
          </div>
          <p className="text-xs text-subtle">Provide at least one way to contact the customer.</p>
          <div className="space-y-2">
            <Label htmlFor={`${formId}-reason`}>Reason for appointment</Label>
            <Textarea id={`${formId}-reason`} name="reason" rows={3} required maxLength={500} value={reason}
              onChange={(event) => setReason(event.target.value)} placeholder="What is the appointment for?" className="min-h-24 rounded-lg px-3 py-2.5" />
          </div>
        </fieldset>}

        <fieldset className="space-y-4">
          <legend className="mb-2 text-base font-semibold">Appointment time</legend>
          <div className="grid gap-4 sm:grid-cols-[1.6fr_1fr]">
            <div className="space-y-2">
              <Label htmlFor={`${formId}-start`}>Start date and time</Label>
              <Input id={`${formId}-start`} name="startsAt" type="datetime-local" value={startsAt} min={minimumTime} required
                onChange={(event) => setStartsAt(event.target.value)} className="workspace-input h-11" aria-describedby={`${formId}-zone`} />
              <p id={`${formId}-zone`} className="text-xs text-subtle">Asia/Karachi time</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-duration`}>Duration (minutes)</Label>
              <Input id={`${formId}-duration`} name="durationMinutes" type="number" min={1} max={1440} required value={duration}
                onChange={(event) => setDuration(event.target.value)} className="workspace-input h-11" />
            </div>
          </div>
          {!appointment && <Button type="submit" name="intent" value="availability" formNoValidate variant="outline" disabled={pending} className="workspace-button">
            <CalendarCheck aria-hidden="true" /> Check availability
          </Button>}
        </fieldset>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-7">
        <ButtonLink variant="outline" href={appointment ? `/appointments/${appointment.id}` : "/appointments"}>Back</ButtonLink>
        <Button type="submit" name="intent" value="save" disabled={pending} className="workspace-button" size="lg">
          <Check aria-hidden="true" />{pending ? "Working…" : appointment ? "Save new time" : "Book appointment"}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ActionState } from "@/lib/contracts";
import { Notice } from "./primitives";

type DialogAction = (previous: ActionState, fields: FormData) => Promise<ActionState>;

export function ActionDialog({ label, title, description, submit, action, children, danger = false }: {
  label: string; title: string; description: string; submit: string; action: DialogAction; children?: ReactNode; danger?: boolean;
}) {
  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="outline" />}>{label}</DialogTrigger>
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg tracking-tight">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogForm action={action} submit={submit} danger={danger}>{children}</DialogForm>
      </DialogContent>
    </Dialog>
  );
}

function DialogForm({ action, submit, danger, children }: { action: DialogAction; submit: string; danger: boolean; children?: ReactNode }) {
  const [state, runAction, pending] = useActionState(action, {});
  if (state.message) {
    return (
      <div className="space-y-4">
        <Notice>{state.message}</Notice>
        <div className="flex justify-end"><DialogClose render={<Button className="workspace-button" />}>Done</DialogClose></div>
      </div>
    );
  }
  return (
    <form action={runAction} className="space-y-4">
      {state.error && <Notice error>{state.error}</Notice>}
      {children}
      <div className="flex flex-wrap justify-end gap-2">
        <DialogClose render={<Button variant="outline" className="workspace-button" />}>Back</DialogClose>
        <Button type="submit" disabled={pending} className={danger ? "workspace-button bg-[#ac2b46] hover:bg-[#91213a]" : "workspace-button"}>
          {pending ? "Saving…" : submit}
        </Button>
      </div>
    </form>
  );
}

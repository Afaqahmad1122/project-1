"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { signIn } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "./primitives";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, {});
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState("");

  return (
    <form action={action} className="space-y-5">
      {state.error && <Notice error>{state.error}</Notice>}
      <div className="space-y-2">
        <Label htmlFor="login-email">Email address or username</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#897f9e]" aria-hidden="true" />
          <Input id="login-email" name="email" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={254} required
            value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="workspace-input h-11 pl-10" />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="login-password">Password</Label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#897f9e]" aria-hidden="true" />
          <Input id="login-password" name="password" type={visible ? "text" : "password"} autoComplete="current-password"
            placeholder="Enter your password" maxLength={128} required className="workspace-input h-11 pr-10 pl-10" />
          <Button type="button" variant="ghost" size="icon-sm" onClick={() => setVisible(!visible)}
            aria-label={visible ? "Hide password" : "Show password"} className="absolute top-1/2 right-2 -translate-y-1/2 text-subtle">
            {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
      </div>
      <Button type="submit" disabled={pending} className="workspace-button h-11 w-full justify-between" size="lg">
        {pending ? "Signing in…" : "Sign in"}<ArrowRight className="size-4" aria-hidden="true" />
      </Button>
    </form>
  );
}

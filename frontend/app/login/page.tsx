import type { Metadata } from "next";
import { CalendarDays, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/workspace/login-form";
import { Brand } from "@/components/workspace/primitives";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-workspace px-4 py-8 sm:p-8">
      <div className="grid w-full max-w-[1030px] overflow-hidden rounded-[26px] border border-line bg-white shadow-[0_16px_70px_#33246716] md:grid-cols-[1.05fr_1fr]">
        <section className="login-art relative hidden min-h-[590px] flex-col overflow-hidden p-9 text-white md:flex lg:p-11">
          <div className="login-grid pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="workspace-orbit absolute -right-36 -bottom-45 size-[460px] rounded-full" aria-hidden="true" />
          <div className="relative"><Brand inverse /></div>
          <div className="relative mt-15">
            <h2 className="max-w-xs text-[46px] leading-[1.06] font-semibold tracking-[-.06em] lg:text-[52px]">Appointment workspace</h2>
            <p className="mt-4 max-w-[265px] text-sm leading-relaxed text-[#e6dfff]">Manage your calendar and staff accounts in one place.</p>
          </div>
          <div className="relative mt-auto grid h-44 w-[260px] rotate-[-9deg] grid-cols-5 gap-2 self-center rounded-2xl border border-white/30 bg-white/12 p-4 shadow-xl" aria-hidden="true">
            <div className="col-span-5 flex h-6 items-center gap-2 text-[#ece3ff]">
              <CalendarDays className="size-5" /><span className="h-1.5 w-16 rounded-full bg-white/60" />
            </div>
            {Array.from({ length: 15 }, (_, index) => <span key={index} className={`rounded-md border border-white/14 ${[3, 6, 12].includes(index) ? "bg-[#b69bff]" : "bg-white/6"}`} />)}
          </div>
        </section>
        <section className="flex flex-col justify-center px-6 py-10 sm:px-12 md:min-h-[590px] lg:px-16">
          <div className="mb-9 md:hidden"><Brand /></div>
          <div className="mb-7">
            <span className="mb-4 grid size-11 place-items-center rounded-xl bg-violet-soft text-primary"><ShieldCheck className="size-5" aria-hidden="true" /></span>
            <h1 className="text-4xl font-semibold tracking-[-.06em] text-ink">Sign in</h1>
            <p className="mt-2 text-sm leading-relaxed text-subtle">Enter your Daybook account details.</p>
          </div>
          <LoginForm />
        </section>
      </div>
    </main>
  );
}

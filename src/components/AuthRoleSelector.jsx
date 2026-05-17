import { ShieldCheck, User, ArrowRight } from "lucide-react";

export default function AuthRoleSelector({ onChooseAdmin, onChooseOperator }) {
  return (
    <div className="w-full max-w-4xl px-4 animate-slide-up">
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Welcome to ZidiFlow
        </h1>
        <p className="mt-4 text-lg text-slate-400">
          Select your workspace access to continue.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <button
          type="button"
          onClick={onChooseAdmin}
          className="group relative flex flex-col items-start rounded-3xl border border-white/5 bg-white/[0.02] p-8 text-left transition-all duration-300 hover:border-emerald-500/30 hover:bg-emerald-500/[0.02] hover:shadow-[0_0_40px_-15px_rgba(16,185,129,0.2)]"
        >
          <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20 transition-all group-hover:scale-110 group-hover:ring-emerald-500/40">
            <ShieldCheck size={28} />
          </div>
          <h2 className="text-xl font-bold text-white transition-colors group-hover:text-emerald-400">
            Administrator
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Full control over payments, staff management, financial records, and business configurations.
          </p>
          <div className="mt-8 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-500 opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100">
            Access Dashboard <ArrowRight size={14} />
          </div>
        </button>

        <button
          type="button"
          onClick={onChooseOperator}
          className="group relative flex flex-col items-start rounded-3xl border border-white/5 bg-white/[0.02] p-8 text-left transition-all duration-300 hover:border-emerald-500/30 hover:bg-emerald-500/[0.02] hover:shadow-[0_0_40px_-15px_rgba(16,185,129,0.2)]"
        >
          <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 text-slate-300 ring-1 ring-white/10 transition-all group-hover:scale-110 group-hover:ring-white/20">
            <User size={28} />
          </div>
          <h2 className="text-xl font-bold text-white">
            Staff Operator
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Quick-access terminal for processing customer payments and viewing personal transaction history.
          </p>
          <div className="mt-8 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100">
            Open Terminal <ArrowRight size={14} />
          </div>
        </button>
      </div>

      <div className="mt-12 flex items-center justify-center gap-3 rounded-2xl border border-white/5 bg-white/[0.01] px-6 py-4 text-sm text-slate-500">
        <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
        <p>Enterprise-grade encryption active for all financial operations.</p>
      </div>
    </div>
  );
}

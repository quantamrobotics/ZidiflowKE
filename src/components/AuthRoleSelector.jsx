import { ShieldCheck, User, ArrowRight } from "lucide-react";

export default function AuthRoleSelector({ onChooseAdmin, onChooseOperator }) {
  return (
    <div className="w-full max-w-4xl px-4 animate-slide-up py-8 sm:py-0">
      <div className="mb-8 sm:mb-12 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
          Welcome to ZidiFlow
        </h1>
        <p className="mt-3 text-base text-slate-400 sm:text-lg">
          Select your workspace access to continue.
        </p>
      </div>

      <div className="grid gap-4 sm:gap-6 sm:grid-cols-2">
        <button
          type="button"
          onClick={onChooseAdmin}
          className="group relative flex flex-col items-start rounded-2xl sm:rounded-3xl border border-white/5 bg-white/[0.02] p-6 sm:p-8 text-left transition-all duration-300 hover:border-emerald-500/30 hover:bg-emerald-500/[0.02] hover:shadow-[0_0_40px_-15px_rgba(16,185,129,0.2)]"
        >
          <div className="mb-4 sm:mb-6 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl sm:rounded-2xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20 transition-all group-hover:scale-110 group-hover:ring-emerald-500/40">
            <ShieldCheck size={24} className="sm:hidden" />
            <ShieldCheck size={28} className="hidden sm:block" />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white transition-colors group-hover:text-emerald-400">
            Administrator
          </h2>
          <p className="mt-2 sm:mt-3 text-xs sm:text-sm leading-relaxed text-slate-400">
            Full control over payments, staff management, financial records, and business configurations.
          </p>
          <div className="mt-6 sm:mt-8 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-emerald-500 sm:opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100">
            Admin Dashboard <ArrowRight size={14} />
          </div>
        </button>

        <button
          type="button"
          onClick={onChooseOperator}
          className="group relative flex flex-col items-start rounded-2xl sm:rounded-3xl border border-white/5 bg-white/[0.02] p-6 sm:p-8 text-left transition-all duration-300 hover:border-emerald-500/30 hover:bg-emerald-500/[0.02] hover:shadow-[0_0_40px_-15px_rgba(16,185,129,0.2)]"
        >
          <div className="mb-4 sm:mb-6 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl sm:rounded-2xl bg-white/5 text-slate-300 ring-1 ring-white/10 transition-all group-hover:scale-110 group-hover:ring-white/20">
            <User size={24} className="sm:hidden" />
            <User size={28} className="hidden sm:block" />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white">
            Staff Operator
          </h2>
          <p className="mt-2 sm:mt-3 text-xs sm:text-sm leading-relaxed text-slate-400">
            Quick-access terminal for processing customer payments and viewing personal transaction history.
          </p>
          <div className="mt-6 sm:mt-8 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white sm:opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100">
            Operator's Dashboard <ArrowRight size={14} />
          </div>
        </button>
      </div>

      <div className="mt-8 sm:mt-12 flex items-center justify-center gap-3 rounded-xl sm:rounded-2xl border border-white/5 bg-white/[0.01] px-4 sm:px-6 py-3 sm:py-4 text-[10px] sm:text-sm text-slate-500">
        {/* <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" /> */}
        <p>Enterprise-grade encryption active for all financial operations.</p>
      </div>
    </div>
  );
}

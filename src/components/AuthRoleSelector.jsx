import { CreditCard, ShieldCheck, User } from "lucide-react";

export default function AuthRoleSelector({ onChooseAdmin, onChooseOperator }) {
  return (
    <div className="grid w-full max-w-3xl gap-4 sm:grid-cols-2">
      <button
        type="button"
        onClick={onChooseAdmin}
        className="group rounded-[1.75rem] border border-white/15 bg-white/10 p-5 text-left shadow-2xl shadow-emerald-950/20 backdrop-blur-2xl transition hover:border-emerald-300/35 hover:bg-white/15"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-300/25 bg-emerald-300/10 text-emerald-100">
          <ShieldCheck size={22} strokeWidth={1.8} />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-200/75">
          Administrator
        </p>
        <h2 className="mt-2 text-xl font-semibold text-white">
          Admin Login / Signup
        </h2>
        <p className="mt-3 text-sm leading-6 text-white/60">
          Manage payments, operators, records, and business settings.
        </p>
      </button>

      <button
        type="button"
        onClick={onChooseOperator}
        className="group rounded-[1.75rem] border border-white/15 bg-white/10 p-5 text-left shadow-2xl shadow-emerald-950/20 backdrop-blur-2xl transition hover:border-emerald-300/35 hover:bg-white/15"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-emerald-100">
          <User size={22} strokeWidth={1.8} />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-200/75">
          Operator
        </p>
        <h2 className="mt-2 text-xl font-semibold text-white">
          Operator Login
        </h2>
        <p className="mt-3 text-sm leading-6 text-white/60">
          Use your 6-digit staff ID and PIN to request customer payments.
        </p>
      </button>

      <div className="sm:col-span-2 rounded-[1.5rem] border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/60">
        <CreditCard size={17} className="mr-2 inline text-emerald-200" />
        Operators are created by an Admin before they can access ZidiFlow.
      </div>
    </div>
  );
}

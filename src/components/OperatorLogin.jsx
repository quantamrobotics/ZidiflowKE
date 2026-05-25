import { useState } from "react";
import { ArrowLeft, BadgeCheck, CheckCircle2, LockKeyhole, ShieldAlert, XCircle } from "lucide-react";

export default function OperatorLogin({
  authLoading,
  authMessage,
  authMessageType = "error",
  onBack,
  onSubmit,
  ...componentProps
}) {
  const Spinner = componentProps.Spinner;
  const [operatorId, setOperatorId] = useState("");
  const [pin, setPin] = useState("");
  const [operator, setOperator] = useState(null);
  const [isPinSetup, setIsPinSetup] = useState(false);
  const [error, setError] = useState("");

  const handleBack = () => {
    if (operator) {
      setOperator(null);
      setIsPinSetup(false);
      setPin("");
      setError("");
    } else {
      onBack();
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!operatorId) {
      setError("Please enter your 6-digit staff ID.");
      return;
    }

    const data = await onSubmit({
      operatorId,
      pin: operator ? pin : "",
    });

    if (data) {
      if (data.requiresPinSetup) {
        setOperator(data.operator);
        setIsPinSetup(true);
      } else if (data.requiresPin) {
        setOperator(data.operator);
        setIsPinSetup(false);
      }
    }
  };

  return (
    <div className="w-full space-y-6 sm:space-y-8 animate-slide-up">
      <button
        type="button"
        onClick={handleBack}
        disabled={authLoading}
        className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500 hover:text-white transition-colors"
      >
        <ArrowLeft size={14} /> {operator ? "Back to ID" : "Back"}
      </button>

      <div className="text-center">
        <div className="mx-auto mb-4 sm:mb-6 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
          <BadgeCheck size={32} />
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Operator Terminal</h2>
        <p className="mt-2 text-sm sm:text-base text-slate-400">Secure access for staff members.</p>
      </div>

      <div className="glass-panel overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] border border-white/5 shadow-2xl">
        <div className="bg-white/[0.02] p-6 sm:p-8">
          <form onSubmit={handleFormSubmit} className="space-y-6">
            {!operator ? (
              <div className="space-y-1.5">
                <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  Staff Identification
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={operatorId}
                    onChange={(e) => setOperatorId(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Enter 6-digit ID"
                    className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-4 text-center text-xl font-bold tracking-[0.2em] text-white outline-none focus:border-emerald-500/40"
                    autoFocus
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex items-center gap-4 rounded-2xl border border-white/5 bg-white/5 p-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
                    <LockKeyhole size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-bold text-white">{operator.name}</p>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">ID: {operator.id}</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    {isPinSetup ? "Establish New PIN" : "Security PIN"}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="••••"
                    className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-4 text-center text-2xl font-black tracking-[0.5em] text-white outline-none focus:border-emerald-500/40"
                    autoFocus
                  />
                  {isPinSetup && (
                    <p className="px-1 text-[10px] font-medium text-amber-400/80 italic">
                      First-time login: Create your 4-digit PIN.
                    </p>
                  )}
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-xs font-bold text-red-400">
                <ShieldAlert size={14} /> {error}
              </div>
            )}

            {authMessage && (
              <div
                className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                  authMessageType === "success"
                    ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                    : "border-red-500/20 bg-red-500/10 text-red-300"
                }`}
              >
                <div
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    authMessageType === "success"
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-red-500/10 text-red-400"
                  }`}
                >
                  {authMessageType === "success" ? (
                    <CheckCircle2 size={15} />
                  ) : (
                    <XCircle size={15} />
                  )}
                </div>
                <p className="leading-6">{authMessage}</p>
              </div>
            )}

            <div className="flex flex-col gap-3 pt-2">
              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-2xl bg-emerald-500 py-4 text-sm font-bold text-black transition-all hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-50"
              >
                {authLoading ? (
                  <Spinner className="border-black/20 border-t-black" />
                ) : !operator ? (
                  "Continue to PIN"
                ) : isPinSetup ? (
                  "Finalize Setup"
                ) : (
                  "Authenticate"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
      
      <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-600">
        <ShieldAlert size={12} /> Access restricted to authorized personnel only.
      </div>
    </div>
  );
}

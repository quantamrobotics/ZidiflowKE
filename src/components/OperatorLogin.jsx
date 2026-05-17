import { useState } from "react";
import { ArrowLeft, BadgeCheck, LockKeyhole } from "lucide-react";

export default function OperatorLogin({
  authLoading,
  onBack,
  onSubmit,
  ...componentProps
}) {
  const Spinner = componentProps.Spinner;
  const [operatorId, setOperatorId] = useState("");
  const [pin, setPin] = useState("");
  const [operator, setOperator] = useState(null);
  const [isPinSetup, setIsPinSetup] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const result = await onSubmit({ operatorId, pin });

    if (result?.requiresPinSetup) {
      setOperator(result.operator);
      setIsPinSetup(true);
      setPin("");
    } else if (result?.requiresPin) {
      setOperator(result.operator);
      setIsPinSetup(false);
      setPin("");
    }
  };

  return (
    <div className="w-full max-w-md rounded-[1.75rem] border border-white/15 bg-white/10 p-5 shadow-2xl shadow-emerald-950/30 backdrop-blur-2xl sm:p-6">
      <button
        type="button"
        onClick={onBack}
        disabled={authLoading}
        className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-white/65 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        <ArrowLeft size={16} />
        Back
      </button>

      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-300/25 bg-emerald-300/10 text-emerald-100">
          {isPinSetup ? (
            <BadgeCheck size={22} strokeWidth={1.8} />
          ) : (
            <LockKeyhole size={22} strokeWidth={1.8} />
          )}
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-200/75">
            Operator
          </p>
          <h2 className="mt-1 text-xl font-semibold text-white">
            {operator
              ? isPinSetup
                ? "Set your PIN"
                : "Enter your PIN"
              : "Operator Login"}
          </h2>
        </div>
      </div>

      {operator && (
        <div className="mb-4 rounded-2xl border border-emerald-300/15 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">
          {operator.name} - ID {operator.id}
        </div>
      )}

      <form className="space-y-3" onSubmit={handleSubmit}>
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={operatorId}
          onChange={(event) =>
            setOperatorId(event.target.value.replace(/\D/g, "").slice(0, 6))
          }
          placeholder="6-digit operator ID"
          disabled={authLoading || isPinSetup}
          className="w-full select-text rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none backdrop-blur-xl disabled:cursor-not-allowed disabled:opacity-70"
        />

        {operator && (
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(event) =>
              setPin(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder={isPinSetup ? "Create 6-digit PIN" : "6-digit PIN"}
            disabled={authLoading}
            className="w-full select-text rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none backdrop-blur-xl disabled:cursor-not-allowed disabled:opacity-70"
          />
        )}

        <button
          type="submit"
          disabled={authLoading}
          className="flex w-full cursor-pointer items-center justify-center rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {authLoading ? (
            <span className="inline-flex items-center gap-2">
              <Spinner />
              Checking...
            </span>
          ) : operator && isPinSetup ? (
            "Save PIN and Login"
          ) : operator ? (
            "Login"
          ) : (
            "Continue"
          )}
        </button>
      </form>
    </div>
  );
}

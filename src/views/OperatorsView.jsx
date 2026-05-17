import { Ban, Pencil, RotateCcw, Trash2, UserPlus } from "lucide-react";

export default function OperatorsView({
  activeView,
  formatPhoneDisplay,
  newOperator,
  onCreateOperator,
  onDeleteOperator,
  onEditOperator,
  onResetOperatorPin,
  onToggleOperatorStatus,
  operators,
  operatorSaving,
  setNewOperator,
  ...componentProps
}) {
  const Spinner = componentProps.Spinner;
  const updateField = (field, value) => {
    setNewOperator((current) => ({
      ...current,
      [field]: value,
    }));
  };

  return (
    <section
      className={`min-w-0 rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7 ${activeView === "operators" ? "" : "hidden"}`}
    >
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-sm font-medium text-emerald-200">Operators</p>
          <h2 className="mt-1 text-2xl font-semibold text-white">
            Employee access
          </h2>
        </div>
      </div>

      <form
        className="mb-5 grid gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 lg:grid-cols-[1fr_1fr_1fr_auto]"
        onSubmit={onCreateOperator}
      >
        <input
          type="text"
          value={newOperator.name}
          onChange={(event) => updateField("name", event.target.value)}
          placeholder="Operator name"
          disabled={operatorSaving}
          className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400/40 disabled:opacity-70"
        />
        <input
          type="text"
          value={newOperator.nationalId}
          onChange={(event) => updateField("nationalId", event.target.value)}
          placeholder="National ID"
          disabled={operatorSaving}
          className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400/40 disabled:opacity-70"
        />
        <input
          type="tel"
          value={newOperator.phone}
          onChange={(event) => updateField("phone", event.target.value)}
          placeholder="Phone number"
          disabled={operatorSaving}
          className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400/40 disabled:opacity-70"
        />
        <button
          type="submit"
          disabled={operatorSaving}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {operatorSaving ? <Spinner /> : <UserPlus size={17} />}
          Add
        </button>
      </form>

      <div className="overflow-hidden rounded-3xl border border-white/20 bg-white/10 shadow-xl backdrop-blur-xl">
        <div className="hidden grid-cols-[0.8fr_1.2fr_1fr_1fr_0.8fr_1.4fr] gap-3 border-b border-white/15 bg-white/10 px-4 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-white/70 lg:grid">
          <div>ID</div>
          <div>Name</div>
          <div>National ID</div>
          <div>Phone</div>
          <div>Status</div>
          <div>Actions</div>
        </div>

        <div className="max-h-[520px] overflow-y-auto">
          {operators.length === 0 ? (
            <div className="p-6 text-sm text-white/60">
              No operators have been added yet.
            </div>
          ) : (
            operators.map((operator) => (
              <article
                key={operator.id}
                className="grid gap-3 border-b border-white/5 p-4 text-sm text-white/85 lg:grid-cols-[0.8fr_1.2fr_1fr_1fr_0.8fr_1.4fr] lg:items-center"
              >
                <div className="font-mono text-emerald-100">{operator.id}</div>
                <div>{operator.name}</div>
                <div className="text-white/70">{operator.nationalId}</div>
                <div>{formatPhoneDisplay(operator.phone)}</div>
                <div>
                  <span
                    className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${
                      operator.status === "active"
                        ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-200"
                        : "border-red-400/30 bg-red-400/15 text-red-200"
                    }`}
                  >
                    {operator.status}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onEditOperator(operator)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/60 transition hover:bg-white/10 hover:text-white"
                    title="Edit operator"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleOperatorStatus(operator)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/60 transition hover:bg-amber-400/15 hover:text-amber-100"
                    title={operator.status === "active" ? "Suspend" : "Unsuspend"}
                  >
                    <Ban size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onResetOperatorPin(operator)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/60 transition hover:bg-emerald-400/15 hover:text-emerald-100"
                    title="Reset PIN"
                  >
                    <RotateCcw size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteOperator(operator)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/60 transition hover:bg-red-500/15 hover:text-red-200"
                    title="Delete operator"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

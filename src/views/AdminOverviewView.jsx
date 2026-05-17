import { CalendarDays, CreditCard, Users } from "lucide-react";

export default function AdminOverviewView({
  activeView,
  collectionMetrics,
  formatAmount,
  operators,
  summary,
}) {
  const activeOperators = operators.filter(
    (operator) => operator.status === "active",
  ).length;
  const suspendedOperators = operators.length - activeOperators;

  return (
    <section
      className={`min-w-0 rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7 ${activeView === "overview" ? "" : "hidden"}`}
    >
      <div className="mb-6">
        <p className="text-sm font-medium text-emerald-200">Overview</p>
        <h2 className="mt-1 text-2xl font-semibold text-white">
          Business performance
        </h2>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {[
          ["Today", collectionMetrics.today],
          ["This week", collectionMetrics.week],
          ["This month", collectionMetrics.month],
        ].map(([label, metric]) => (
          <div
            key={label}
            className="rounded-2xl border border-white/10 bg-black/20 p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
                Collected {label}
              </p>
              <CalendarDays size={16} className="text-emerald-200/80" />
            </div>
            <p className="mt-3 text-xl font-semibold text-white">
              KES {formatAmount(metric.total)}
            </p>
            <p className="mt-1 text-xs text-white/50">
              {metric.count} complete {metric.count === 1 ? "payment" : "payments"}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <CreditCard size={18} className="text-emerald-200/80" />
          <p className="mt-3 text-2xl font-semibold text-white">
            {summary.total}
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.16em] text-white/45">
            Recent transactions
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <Users size={18} className="text-emerald-200/80" />
          <p className="mt-3 text-2xl font-semibold text-white">
            {activeOperators}
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.16em] text-white/45">
            Active operators
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <Users size={18} className="text-amber-200/80" />
          <p className="mt-3 text-2xl font-semibold text-white">
            {suspendedOperators}
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.16em] text-white/45">
            Suspended operators
          </p>
        </div>
      </div>
    </section>
  );
}

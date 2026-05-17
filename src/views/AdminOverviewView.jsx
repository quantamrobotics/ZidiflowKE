import { 
  TrendingUp, 
  CreditCard, 
  Users, 
  ArrowUpRight, 
  Calendar,
  Activity
} from "lucide-react";

export default function AdminOverviewView({
  activeView,
  collectionMetrics,
  formatAmount,
  operators,
  summary,
  loading,
}) {
  const activeOperatorsCount = operators.filter(
    (op) => op.status === "active",
  ).length;

  if (activeView !== "overview") return null;

  const MetricSkeleton = () => (
    <div className="animate-pulse flex flex-col gap-4">
      <div className="h-10 w-10 rounded-xl bg-white/5" />
      <div className="h-4 w-24 bg-white/5 rounded" />
      <div className="h-8 w-32 bg-white/5 rounded" />
    </div>
  );

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Page Header */}
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-white">Dashboard Overview</h1>
        <p className="text-sm text-slate-400">Real-time business performance and operational metrics.</p>
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Primary Metric: Today's Collection */}
        <div className="lg:col-span-2 relative overflow-hidden rounded-3xl border border-emerald-500/20 bg-emerald-500/[0.02] p-6 shadow-[0_0_50px_-12px_rgba(16,185,129,0.1)]">
          {loading ? (
            <div className="relative z-10 py-4">
               <MetricSkeleton />
               <div className="mt-8 h-1 w-full bg-emerald-500/10 rounded" />
            </div>
          ) : (
            <div className="relative z-10">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
                  <TrendingUp size={20} />
                </div>
                <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400 ring-1 ring-emerald-500/20">
                  Live <Activity size={10} className="animate-pulse" />
                </span>
              </div>
              <div className="mt-8">
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-500/70">Total Collected Today</p>
                <h3 className="mt-2 text-4xl font-black tracking-tight text-white font-mono-tabular">
                  KES {formatAmount(collectionMetrics.today.total)}
                </h3>
              </div>
              <div className="mt-6 flex items-center gap-4 border-t border-emerald-500/10 pt-4">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Transactions</span>
                  <span className="text-sm font-bold text-white">{collectionMetrics.today.count}</span>
                </div>
                <div className="h-8 w-px bg-emerald-500/10" />
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Avg. Size</span>
                  <span className="text-sm font-bold text-white">
                    KES {formatAmount(collectionMetrics.today.count > 0 ? collectionMetrics.today.total / collectionMetrics.today.count : 0)}
                  </span>
                </div>
              </div>
            </div>
          )}
          {/* Decorative background element */}
          <div className="absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-emerald-500/5 blur-3xl" />
        </div>

        {/* Weekly Metric */}
        <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-6 transition-colors hover:border-white/10">
          {loading ? <MetricSkeleton /> : (
            <>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-400 ring-1 ring-white/10">
                <Calendar size={20} />
              </div>
              <p className="mt-6 text-xs font-bold uppercase tracking-widest text-slate-500">Weekly Performance</p>
              <h4 className="mt-2 text-xl font-bold text-white font-mono-tabular">
                KES {formatAmount(collectionMetrics.week.total)}
              </h4>
              <p className="mt-2 text-[10px] text-slate-500">
                Across {collectionMetrics.week.count} payments this week
              </p>
            </>
          )}
        </div>

        {/* Monthly Metric */}
        <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-6 transition-colors hover:border-white/10">
          {loading ? <MetricSkeleton /> : (
            <>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-400 ring-1 ring-white/10">
                <Activity size={20} />
              </div>
              <p className="mt-6 text-xs font-bold uppercase tracking-widest text-slate-500">Monthly Volume</p>
              <h4 className="mt-2 text-xl font-bold text-white font-mono-tabular">
                KES {formatAmount(collectionMetrics.month.total)}
              </h4>
              <p className="mt-2 text-[10px] text-slate-500">
                Total for current billing cycle
              </p>
            </>
          )}
        </div>

        {/* Operator Stats */}
        <div className="md:col-span-2 rounded-3xl border border-white/5 bg-white/[0.02] p-6 flex items-center justify-between">
          {loading ? <MetricSkeleton /> : (
            <>
              <div className="space-y-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400 ring-1 ring-blue-500/20">
                  <Users size={20} />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Staff Distribution</p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-white">{activeOperatorsCount}</span>
                    <span className="text-xs text-slate-500">Active Operators</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 rounded-full border border-emerald-500/10 bg-emerald-500/5 px-3 py-1.5">
                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">{activeOperatorsCount} Online</span>
                </div>
                <div className="flex items-center gap-2 rounded-full border border-white/5 bg-white/5 px-3 py-1.5">
                    <div className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{operators.length - activeOperatorsCount} Suspended</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Transaction Pulse */}
        <div className="md:col-span-2 rounded-3xl border border-white/5 bg-white/[0.02] p-6 flex flex-col justify-between overflow-hidden relative">
          {loading ? <MetricSkeleton /> : (
            <>
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/10 text-orange-400 ring-1 ring-orange-500/20">
                  <CreditCard size={20} />
                </div>
                <p className="mt-6 text-xs font-bold uppercase tracking-widest text-slate-500">Recent Load</p>
                <h4 className="mt-2 text-2xl font-bold text-white">
                  {summary.total} <span className="text-sm font-medium text-slate-500">Entries</span>
                </h4>
              </div>
              <div className="mt-4 flex gap-1 items-end h-8">
                {[35, 60, 45, 90, 65, 80, 40, 70, 85, 50, 75, 95].map((h, i) => (
                  <div key={i} className="flex-1 bg-white/5 rounded-t-sm transition-all hover:bg-emerald-500/40" style={{ height: `${h}%` }} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}


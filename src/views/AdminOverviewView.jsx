import { useState, useMemo, useEffect } from "react";
import { 
  TrendingUp, 
  CreditCard, 
  Users, 
  ArrowUpRight, 
  Calendar,
  Activity,
  BarChart3,
  LineChart as LineChartIcon
} from "lucide-react";

const MetricSkeleton = () => (
  <div className="animate-pulse flex flex-col gap-4">
    <div className="h-10 w-10 rounded-xl bg-white/5" />
    <div className="h-4 w-24 bg-white/5 rounded" />
    <div className="h-8 w-32 bg-white/5 rounded" />
  </div>
);

export default function AdminOverviewView({
  activeView,
  collectionMetrics,
  dailyMetrics,
  formatAmount,
  operators,
  summary,
  loading,
  metricsTransactions,
}) {
  const [chartType, setChartType] = useState("line");
  const [chartWidth, setChartWidth] = useState(
    Math.min(Math.max(window.innerWidth * 0.8, 500), 900)
  );

  useEffect(() => {
    const handleResize = () => {
      setChartWidth(Math.min(Math.max(window.innerWidth * 0.8, 500), 900));
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const activeOperatorsCount = operators.filter(
    (op) => op.status === "active",
  ).length;

  const trendData = useMemo(() => {
    // We aggregate daily totals from metricsTransactions to supplement dailyMetrics.
    const transactionDailyMap = {};
    if (metricsTransactions) {
      metricsTransactions.forEach(tx => {
        if (tx.status !== "Complete") return;
        const dateKey = String(tx.date || "").trim();
        if (!dateKey) return;
        
        if (!transactionDailyMap[dateKey]) {
          transactionDailyMap[dateKey] = { total: 0, count: 0 };
        }
        const isSplit = String(tx.paymentMethod).toUpperCase() === "SPLIT";
        const cash = Number(tx.splitCash) || 0;
        const mpesa = Number(tx.splitMpesa || tx.mpesaAmount) || 0;
        const amt = Number(tx.amount) || 0;
        const txActualTotal = (isSplit && (cash > 0 || mpesa > 0)) ? Math.max(amt, cash + mpesa) : amt;
        transactionDailyMap[dateKey].total += txActualTotal;
        transactionDailyMap[dateKey].count += 1;
      });
    }

    // Get last 7 days including today
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().split("T")[0];
      const label = d.toLocaleDateString("en-KE", { weekday: "short" });
      
      const metricDay = (dailyMetrics || []).find(m => m.date === dateKey);
      const txDay = transactionDailyMap[dateKey];
      
      const metricTotal = metricDay ? Number(metricDay.total) : 0;
      const metricCount = metricDay ? Number(metricDay.count) : 0;
      
      const txTotal = txDay ? txDay.total : 0;
      const txCount = txDay ? txDay.count : 0;

      days.push({
        label,
        total: Math.max(metricTotal, txTotal),
        count: Math.max(metricCount, txCount),
        date: dateKey
      });
    }
    return days;
  }, [dailyMetrics, metricsTransactions]);

  if (activeView !== "overview") return null;

  const trendMax = Math.max(...trendData.map(d => d.total), 0);
  const trendMin = Math.min(...trendData.map(d => d.total));
  
  // Dynamic Scaling Logic:
  // If the minimum value is more than 40% of the maximum, we lift the baseline
  // to make small fluctuations more visible. Otherwise, we start from 0 for context.
  const shouldLiftBaseline = trendMin > trendMax * 0.4 && (trendMax - trendMin) > 0;
  const displayMin = shouldLiftBaseline ? Math.max(0, trendMin - (trendMax - trendMin) * 0.2) : 0;
  const displayMax = trendMax + (trendMax - displayMin) * 0.15 || 100;
  const effectiveRange = displayMax - displayMin;

  const chartHeight = 160;

  const getY = (val) => chartHeight - ((val - displayMin) / effectiveRange) * chartHeight;

  return (
    <div className="space-y-4 md:space-y-6 animate-slide-up">
      {/* Page Header */}
      <div className="flex flex-col gap-1 md:gap-2 px-2 md:px-0">
        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white">Dashboard Overview</h1>
        <p className="text-xs md:text-sm text-slate-400">Real-time business performance and operational metrics.</p>
      </div>

      {/* Main Trend Chart Section */}
      <div className="rounded-[1.5rem] md:rounded-[2.5rem] border border-white/5 bg-[#0a0f0d] p-4 md:p-8 shadow-2xl relative overflow-hidden group">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6 mb-6 md:mb-10">
          <div>
            <h3 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
               <Activity size={18} className="text-emerald-400 animate-pulse" />
               7-Day Collection Trend
            </h3>
            <p className="text-[10px] md:text-xs font-medium text-slate-500 mt-1">Daily revenue performance across all terminals</p>
          </div>
          
          <div className="flex p-1 bg-white/5 rounded-xl md:rounded-2xl border border-white/10 shrink-0 w-full md:w-auto">
            <button 
              onClick={() => setChartType("line")}
              className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-3 md:px-6 py-2 md:py-3 rounded-lg md:rounded-xl text-[10px] md:text-sm font-black uppercase tracking-widest transition-all ${chartType === 'line' ? 'bg-emerald-500 text-black shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <LineChartIcon size={16} md:size={18} /> Line
            </button>
            <button 
              onClick={() => setChartType("bar")}
              className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-3 md:px-6 py-2 md:py-3 rounded-lg md:rounded-xl text-[10px] md:text-sm font-black uppercase tracking-widest transition-all ${chartType === 'bar' ? 'bg-emerald-500 text-black shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <BarChart3 size={16} md:size={18} /> Bar
            </button>
          </div>
        </div>

        {loading ? (
          <div className="h-[200px] md:h-[280px] flex items-center justify-center">
            <div className="flex gap-2 md:gap-4 items-end h-32 md:h-48">
              {[40, 70, 45, 90, 65, 80, 50].map((h, i) => (
                <div key={i} className="w-8 md:w-12 bg-white/5 rounded-t-lg md:rounded-t-2xl animate-pulse" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
        ) : (
          <div className="relative h-[220px] md:h-[300px] w-full mt-4">
            <svg viewBox={`-40 -30 ${chartWidth + 80} 260`} className="w-full h-full overflow-visible">
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((p, i) => (
                <line 
                  key={i} 
                  x1="0" y1={chartHeight * (1 - p)} 
                  x2={chartWidth} y2={chartHeight * (1 - p)} 
                  stroke="rgba(255,255,255,0.08)" 
                  strokeWidth="1" 
                />
              ))}

              {chartType === "line" ? (
                <>
                  {/* Area Gradient */}
                  <defs>
                    <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.2" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  
                  {/* Area under line */}
                  <path
                    d={`M 0,${chartHeight} ` + trendData.map((d, i) => {
                      const x = (i / (trendData.length - 1)) * chartWidth;
                      const y = getY(d.total);
                      return `L ${x},${y}`;
                    }).join(" ") + ` L ${chartWidth},${chartHeight} Z`}
                    fill="url(#chartGradient)"
                    className="transition-all duration-700"
                  />

                  {/* Main Line */}
                  <path
                    d={trendData.map((d, i) => {
                      const x = (i / (trendData.length - 1)) * chartWidth;
                      const y = getY(d.total);
                      return (i === 0 ? "M" : "L") + ` ${x},${y}`;
                    }).join(" ")}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="transition-all duration-700"
                  />

                  {/* Data Points */}
                  {trendData.map((d, i) => {
                    const x = (i / (trendData.length - 1)) * chartWidth;
                    const y = getY(d.total);
                    return (
                      <g key={i} className="group/point">
                        <circle cx={x} cy={y} r="6" fill="#0a0f0d" stroke="#10b981" strokeWidth="3" />
                        <text 
                          x={x} y={y - 15} 
                          textAnchor="middle" 
                          className="text-[12px] md:text-[14px] font-bold fill-white pointer-events-none"
                        >
                          {d.total > 0 ? formatAmount(d.total) : ""}
                        </text>
                      </g>
                    );
                  })}
                </>
              ) : (
                /* Bar Chart */
                trendData.map((d, i) => {
                  const barWidth = 40;
                  const x = (i / (trendData.length - 1)) * chartWidth - barWidth / 2;
                  const y = getY(d.total);
                  const h = Math.max(chartHeight - y, 4);
                  return (
                    <g key={i} className="group/bar">
                      <rect
                        x={x} y={y}
                        width={barWidth} height={h}
                        rx="6"
                        fill="#10b981"
                        fillOpacity="0.3"
                        className="transition-all duration-500 group-hover/bar:fill-opacity-60"
                      />
                      <rect
                        x={x} y={y}
                        width={barWidth} height="4"
                        rx="2"
                        fill="#10b981"
                      />
                      <text 
                        x={x + barWidth/2} y={y - 12} 
                        textAnchor="middle" 
                        className="text-[12px] md:text-[14px] font-bold fill-slate-200"
                      >
                        {d.total > 0 ? formatAmount(d.total) : ""}
                      </text>
                    </g>
                  );
                })
              )}

              {/* Labels with Rotation for Mobile */}
              {trendData.map((d, i) => {
                const x = (i / (trendData.length - 1)) * chartWidth;
                const y = chartHeight + 25;
                return (
                  <g key={i} transform={`translate(${x}, ${y})`}>
                    <text 
                      x="0" y="0" 
                      textAnchor="middle" 
                      className="text-[12px] md:text-[14px] font-medium uppercase tracking-wider fill-slate-500"
                    >
                      {d.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
        
        {/* Decorative corner element */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 blur-[80px] -mr-16 -mt-16 pointer-events-none" />
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Primary Metric: Today's Collection */}
        <div className="lg:col-span-2 relative overflow-hidden rounded-3xl border border-emerald-500/20 bg-emerald-500/[0.02] p-4 md:p-6 shadow-[0_0_50px_-12px_rgba(16,185,129,0.1)]">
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
              </div>
              <div className="mt-6 md:mt-8">
                <p className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-emerald-500/70">Total Collected Today</p>
                <h3 className="mt-2 text-2xl md:text-4xl font-black tracking-tight text-white font-mono-tabular">
                  KES {formatAmount(collectionMetrics.today.total)}
                </h3>
              </div>
              <div className="mt-4 md:mt-6 flex items-center gap-4 border-t border-emerald-500/10 pt-4">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Transactions</span>
                  <span className="text-sm font-bold text-white">{collectionMetrics.today.count}</span>
                </div>
                <div className="h-8 w-px bg-emerald-500/10" />
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Avg.</span>
                  <span className="text-sm font-bold text-white">
                    KES {formatAmount(collectionMetrics.today.count > 0 ? collectionMetrics.today.total / collectionMetrics.today.count : 0)}
                  </span>
                </div>
              </div>
            </div>
          )}
          <div className="absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-emerald-500/5 blur-3xl" />
        </div>

        {/* Weekly Metric */}
        <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-4 md:p-6 transition-colors hover:border-white/10">
          {loading ? <MetricSkeleton /> : (
            <>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-400 ring-1 ring-white/10">
                <Calendar size={20} />
              </div>
              <p className="mt-4 md:mt-6 text-[10px] md:text-xs font-bold uppercase tracking-widest text-slate-500">Weekly Performance</p>
              <h4 className="mt-2 text-lg md:text-xl font-bold text-white font-mono-tabular">
                KES {formatAmount(collectionMetrics.week.total)}
              </h4>
              <p className="mt-2 text-[10px] text-slate-500">
                {collectionMetrics.week.count} payments this week
              </p>
            </>
          )}
        </div>

        {/* Monthly Metric */}
        <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-4 md:p-6 transition-colors hover:border-white/10">
          {loading ? <MetricSkeleton /> : (
            <>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-400 ring-1 ring-white/10">
                <Activity size={20} />
              </div>
              <p className="mt-4 md:mt-6 text-[10px] md:text-xs font-bold uppercase tracking-widest text-slate-500">Monthly Performance</p>
              <h4 className="mt-2 text-lg md:text-xl font-bold text-white font-mono-tabular">
                KES {formatAmount(collectionMetrics.month.total)}
              </h4>
              <p className="mt-2 text-[10px] text-slate-500">
                Current billing cycle
              </p>
            </>
          )}
        </div>

        {/* Operator Stats */}
        <div className="md:col-span-2 rounded-3xl border border-white/5 bg-white/[0.02] p-4 md:p-6 flex items-center justify-between">
          {loading ? <MetricSkeleton /> : (
            <>
              <div className="space-y-3 md:space-y-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400 ring-1 ring-blue-500/20">
                  <Users size={20} />
                </div>
                <div>
                  <p className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-slate-500">Staff Distribution</p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl md:text-3xl font-bold text-white">{operators.length}</span>
                    <span className="text-[10px] md:text-xs text-slate-500 uppercase font-bold tracking-widest">Operators</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 rounded-full border border-emerald-500/10 bg-emerald-500/5 px-3 py-1.5">
                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">{activeOperatorsCount} Active</span>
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
        <div className="md:col-span-2 rounded-3xl border border-white/5 bg-white/[0.02] p-4 md:p-6 flex flex-col justify-between overflow-hidden relative">
          {loading ? <MetricSkeleton /> : (
            <>
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/10 text-orange-400 ring-1 ring-orange-500/20">
                  <CreditCard size={20} />
                </div>
                <div className="mt-4 md:mt-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-slate-500">All Time Transactions</p>
                    <h4 className="mt-2 text-xl md:text-2xl font-bold text-white">
                      {summary.total} <span className="text-sm font-medium text-slate-500">Entries</span>
                    </h4>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-emerald-500/60">All Time Collection</p>
                    <h4 className="mt-2 text-xl md:text-2xl font-bold text-emerald-400">
                      <span className="text-sm font-medium opacity-60 mr-1">KES</span>
                      {formatAmount(summary.totalAmount)}
                    </h4>
                  </div>
                </div>
              </div>
              <div className="mt-6 flex gap-1 items-end h-8 opacity-50">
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


import { 
  CalendarDays, 
  Download, 
  Loader2, 
  Search, 
  ChevronDown,
  ArrowRight,
  Clock,
  User,
  CreditCard,
  X
} from "lucide-react";

export default function HistoryView({
  activeView,
  collectionMetrics,
  downloadLoading,
  filteredSummary,
  filteredTransactions,
  formatAmount,
  formatPhoneDisplay,
  handleDownloadRecords,
  hasActiveHistoryQuery,
  historyLoading,
  historyRef,
  isAdmin,
  operators,
  receiptSearch,
  selectedOperatorId,
  selectedFromDate,
  selectedToDate,
  setReceiptSearch,
  setSelectedOperatorId,
  setSelectedFromDate,
  setSelectedToDate,
  statusClasses,
}) {
  if (activeView !== "history") return null;

  return (
    <div className="space-y-6 animate-slide-up" ref={historyRef}>
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Transaction Records</h1>
          <p className="text-sm text-slate-400">Complete record of all processed customer payments.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-2xl border border-emerald-500/10 bg-emerald-500/5 px-4 py-2 ring-1 ring-emerald-500/20">
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-500/70">Filtered Volume</span>
            <p className="text-sm font-bold text-emerald-400">KES {formatAmount(filteredSummary.totalCollected)}</p>
          </div>
          <button
            onClick={handleDownloadRecords}
            disabled={historyLoading || downloadLoading}
            className="hidden sm:flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 transition hover:bg-slate-100 disabled:opacity-50"
          >
            {downloadLoading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Download size={16} />
            )}
            Download
          </button>
        </div>
      </div>

      {/* Quick Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          { label: "Today", metric: collectionMetrics.today, type: 'today' },
          { label: "This week", metric: collectionMetrics.week, type: 'week' },
          { label: "This month", metric: collectionMetrics.month, type: 'month' },
        ].map(({ label, metric, type }) => (
          <button
            key={label}
            onClick={() => {
              const now = new Date();
              const kenyaTime = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Nairobi" }));
              
              const toKey = (d) => {
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                return `${y}-${m}-${day}`;
              };

              const todayKey = toKey(kenyaTime);

              if (type === 'today') {
                setSelectedFromDate(todayKey);
                setSelectedToDate(todayKey);
              } else if (type === 'week') {
                const weekStart = new Date(kenyaTime);
                const daysSinceMonday = (kenyaTime.getDay() + 6) % 7;
                weekStart.setDate(kenyaTime.getDate() - daysSinceMonday);
                setSelectedFromDate(toKey(weekStart));
                setSelectedToDate("");
              } else if (type === 'month') {
                const monthStartStr = `${kenyaTime.getFullYear()}-${String(kenyaTime.getMonth() + 1).padStart(2, '0')}-01`;
                setSelectedFromDate(monthStartStr);
                setSelectedToDate("");
              }
            }}
            className="flex items-center justify-between rounded-2xl border border-white/5 bg-white/[0.02] p-4 text-left transition hover:border-emerald-500/20 hover:bg-emerald-500/[0.02]"
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</p>
              <p className="mt-1 text-base font-bold text-white">KES {formatAmount(metric.total)}</p>
            </div>
            <div className="text-slate-600">
              <CalendarDays size={18} />
            </div>
          </button>
        ))}
      </div>

      {/* Advanced Filter Bar */}
      <div className="rounded-[2rem] border border-white/5 bg-white/[0.02] p-4">
        <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${isAdmin ? 'xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 px-1">Receipt Number</span>
            <div className="relative group">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors" />
              <input
                type="text"
                value={receiptSearch}
                onChange={(e) => setReceiptSearch(e.target.value.toUpperCase())}
                placeholder="Search code..."
                className="w-full rounded-xl border border-white/5 bg-white/5 px-4 py-2.5 pl-9 pr-9 text-xs font-medium text-white outline-none transition focus:border-emerald-500/40"
              />
              {receiptSearch && (
                <button
                  onClick={() => setReceiptSearch("")}
                  className="absolute inset-y-0 right-3 flex items-center text-slate-500 hover:text-white transition-colors"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {isAdmin && (
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 px-1">Staff Member</span>
              <div className="relative">
                <select
                  value={selectedOperatorId}
                  onChange={(e) => setSelectedOperatorId(e.target.value)}
                  className="w-full cursor-pointer rounded-xl border border-white/5 bg-white/5 px-4 py-2.5 text-xs font-medium text-white outline-none transition focus:border-emerald-500/40 appearance-none"
                >
                  <option value="" className="bg-slate-900">All Personnel</option>
                  {operators.map((op) => (
                    <option key={op.id} value={op.id} className="bg-slate-900">{op.name}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              </div>
            </div>
          )}

          <div className="space-y-1.5 xl:col-span-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 px-1">Date Range</span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={selectedFromDate}
                onChange={(e) => setSelectedFromDate(e.target.value)}
                className="flex-1 rounded-xl border border-white/5 bg-white/5 px-3 py-2.5 text-[11px] text-white outline-none"
              />
              <span className="text-slate-600">/</span>
              <input
                type="date"
                value={selectedToDate}
                onChange={(e) => setSelectedToDate(e.target.value)}
                className="flex-1 rounded-xl border border-white/5 bg-white/5 px-3 py-2.5 text-[11px] text-white outline-none"
              />
            </div>
          </div>

          <div className="flex items-end gap-2">
            <button
              onClick={() => {
                setSelectedFromDate("");
                setSelectedToDate("");
                setReceiptSearch("");
                setSelectedOperatorId("");
              }}
              className="flex-1 rounded-xl border border-white/5 bg-white/5 py-2.5 text-xs font-bold text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              Reset Filters
            </button>
            <button
              onClick={handleDownloadRecords}
              disabled={
                historyLoading || downloadLoading
              }
              className="sm:hidden flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-900"
            >
              {downloadLoading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Download size={18} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Ledger Content */}
      <div className="overflow-hidden rounded-3xl border border-white/5 bg-white/[0.02]">
        
        {/* Desktop Table Layout */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-white/5 bg-white/[0.02]">
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Timestamp</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">Customer Reference</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">M-Pesa Code</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 text-right">Amount</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {historyLoading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-20 text-center">
                    <Loader2 className="mx-auto animate-spin text-emerald-500" size={24} />
                    <p className="mt-4 text-xs font-bold uppercase tracking-widest text-slate-500">
                      {hasActiveHistoryQuery ? "Searching Records..." : "Syncing Records..."}
                    </p>
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-20 text-center text-slate-500 italic text-sm">
                    No matching records found in the ledger.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((item) => (
                  <tr key={item.id} className="group transition-colors hover:bg-white/[0.02]">
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold text-white">{item.date}</div>
                      <div className="mt-0.5 text-[10px] text-slate-500">{item.time}</div>
                    </td>
                    <td className="px-6 py-4 text-xs font-medium text-slate-300">
                      <div className="flex items-center gap-1.5">
                        {String(item.paymentMethod).toUpperCase() === "SPLIT" && (
                          <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                            SPLIT
                          </span>
                        )}
                        <span>{item.phone === "CASH" ? "Cash Sale" : formatPhoneDisplay(item.phone)}</span>
                      </div>
                      {String(item.paymentMethod).toUpperCase() === "SPLIT" && (
                        <div className="text-[10px] text-slate-500 mt-0.5 font-medium">
                          Cash: KES {formatAmount(item.splitCash)} · M-Pesa: KES {formatAmount(item.splitMpesa || (Number(item.amount) - (Number(item.splitCash) || 0)))}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-mono-tabular text-xs font-bold text-emerald-400">
                        {item.mpesaCode || "—"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="text-xs font-black text-white font-mono-tabular">
                        KES {formatAmount(item.amount)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-center">
                        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-widest ${statusClasses(item.status)}`}>
                          {item.status}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card Layout */}
        <div className="lg:hidden divide-y divide-white/5">
           {historyLoading ? (
             <div className="px-6 py-20 text-center">
                <Loader2 className="mx-auto animate-spin text-emerald-500" size={24} />
                <p className="mt-4 text-xs font-bold uppercase tracking-widest text-slate-500">
                  {hasActiveHistoryQuery ? "Searching Records..." : "Syncing Records..."}
                </p>
             </div>
           ) : filteredTransactions.length === 0 ? (
             <div className="px-6 py-20 text-center text-slate-500 italic text-sm">
                No matching records found.
             </div>
           ) : (
             filteredTransactions.map((item) => (
               <div key={item.id} className="p-5 space-y-4">
                  <div className="flex items-start justify-between">
                     <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-400">
                           <Clock size={18} />
                        </div>
                        <div>
                           <p className="text-xs font-bold text-white">{item.date}</p>
                           <p className="text-[10px] font-bold text-slate-500">{item.time}</p>
                        </div>
                     </div>
                     <div className="flex items-center gap-1.5">
                        {String(item.paymentMethod).toUpperCase() === "SPLIT" && (
                          <span className="rounded-full border border-cyan-500/30 bg-cyan-500/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-cyan-400">
                            SPLIT
                          </span>
                        )}
                        <span className={`rounded-full border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest ${statusClasses(item.status)}`}>
                           {item.status}
                        </span>
                     </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 rounded-2xl bg-white/[0.02] p-4 border border-white/5">
                     <div className="space-y-1">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Reference</p>
                        <p className="text-xs font-bold text-white">{item.phone === "CASH" ? "Cash Sale" : formatPhoneDisplay(item.phone)}</p>
                        {String(item.paymentMethod).toUpperCase() === "SPLIT" && (
                          <p className="text-[10px] text-slate-400 font-medium pt-0.5">
                            Cash: {formatAmount(item.splitCash)} · STK: {formatAmount(item.splitMpesa || (Number(item.amount) - (Number(item.splitCash) || 0)))}
                          </p>
                        )}
                     </div>
                     <div className="space-y-1 text-right sm:text-left">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Amount</p>
                        <p className="text-xs font-black text-emerald-400">KES {formatAmount(item.amount)}</p>
                     </div>
                     <div className="col-span-2 pt-2 border-t border-white/5">
                        <div className="space-y-0.5">
                           <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">M-Pesa Code</p>
                           <p className="text-xs font-mono font-bold text-white">{item.mpesaCode || "—"}</p>
                        </div>
                     </div>
                  </div>
               </div>
             ))
           )}
        </div>
      </div>
    </div>
  );
}

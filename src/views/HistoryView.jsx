import { CalendarDays, Download, Loader2, Search, Trash2 } from "lucide-react";

export default function HistoryView({
  activeView,
  collectionMetrics,
  filteredSummary,
  filteredTransactions,
  formatAmount,
  formatPhoneDisplay,
  handleDelete,
  handleDownloadRecords,
  historyError,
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
  return (
                <section
                  ref={historyRef}
                  className={`min-w-0 rounded-[2rem] border border-white/20 bg-white/10 p-5 shadow-[0_10px_40px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-6 ${activeView === "history" ? "" : "hidden"}`}
                >
                  <div className="mb-6 flex flex-col gap-3">
                    <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
                      <div className="text-center sm:text-left">
                        <p className="text-sm font-medium text-emerald-200">
                          Recent activity
                        </p>
                        <h2 className="mt-1 text-2xl font-semibold text-white">
                          History
                        </h2>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <div className="rounded-2xl border border-emerald-300/15 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-100">
                          <span className="text-emerald-100/65">Collected</span>{" "}
                          <span className="font-semibold">
                            KES {formatAmount(filteredSummary.totalCollected)}
                          </span>
                        </div>
                        <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white/80">
                          {historyLoading
                            ? "Loading..."
                            : historyError
                              ? "History unavailable"
                              : `${filteredTransactions.length} records`}
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-3">
                      {[
                        { label: "Today", metric: collectionMetrics.today, type: 'today' },
                        { label: "This week", metric: collectionMetrics.week, type: 'week' },
                        { label: "This month", metric: collectionMetrics.month, type: 'month' },
                      ].map(({ label, metric, type }) => (
                        <div
                          key={label}
                          onClick={() => {
                            const now = new Date();
                            const todayStr = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];
                            
                            if (type === 'today') {
                              setSelectedFromDate(todayStr);
                              setSelectedToDate(todayStr);
                            } else if (type === 'week') {
                              const weekStart = new Date(now);
                              const daysSinceMonday = (now.getDay() + 6) % 7;
                              weekStart.setDate(now.getDate() - daysSinceMonday);
                              const weekStartStr = new Date(weekStart.getTime() - weekStart.getTimezoneOffset() * 60000).toISOString().split('T')[0];
                              setSelectedFromDate(weekStartStr);
                              setSelectedToDate(todayStr);
                            } else if (type === 'month') {
                              const monthStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
                              setSelectedFromDate(monthStartStr);
                              setSelectedToDate(todayStr);
                            }
                          }}
                          className="cursor-pointer rounded-2xl border border-white/10 bg-black/20 p-4 transition hover:border-emerald-400/30 hover:bg-emerald-400/5 group active:scale-[0.98]"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45 group-hover:text-emerald-200/70 transition-colors">
                              {label}
                            </p>
                            <CalendarDays
                              size={16}
                              className="shrink-0 text-emerald-200/80 group-hover:text-emerald-300 transition-colors"
                            />
                          </div>
                          <p className="mt-3 text-xl font-semibold text-white group-hover:text-emerald-50 transition-colors">
                            KES {formatAmount(metric.total)}
                          </p>
                          <p className="mt-1 text-xs text-white/50 group-hover:text-emerald-200/40 transition-colors">
                            {metric.count} complete{" "}
                            {metric.count === 1 ? "payment" : "payments"}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(150px,170px)_minmax(150px,170px)_minmax(180px,1fr)_minmax(160px,180px)_auto] xl:items-end">
                        <div className="min-w-0">
                          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                            From date
                          </label>
                          <input
                            type="date"
                            value={selectedFromDate}
                            max={selectedToDate || undefined}
                            onChange={(e) =>
                              setSelectedFromDate(e.target.value)
                            }
                            className="w-full cursor-pointer select-text rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none backdrop-blur-xl transition focus:border-emerald-400/40"
                          />
                        </div>

                        <div className="min-w-0">
                          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                            To date
                          </label>
                          <input
                            type="date"
                            value={selectedToDate}
                            min={selectedFromDate || undefined}
                            onChange={(e) => setSelectedToDate(e.target.value)}
                            className="w-full cursor-pointer select-text rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none backdrop-blur-xl transition focus:border-emerald-400/40"
                          />
                        </div>

                        <div className="min-w-0">
                          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                            Receipt code
                          </label>
                          <div className="relative">
                            <Search
                              size={16}
                              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/35"
                            />
                            <input
                              type="search"
                              value={receiptSearch}
                              onChange={(e) =>
                                setReceiptSearch(e.target.value.toUpperCase())
                              }
                              placeholder="Search code"
                              className="w-full cursor-pointer select-text rounded-2xl border border-white/20 bg-white/10 px-4 py-3 pl-10 text-sm uppercase text-white placeholder:normal-case placeholder:text-white/35 outline-none backdrop-blur-xl transition focus:border-emerald-400/40"
                            />
                          </div>
                        </div>

                        {isAdmin && (
                          <div className="min-w-0">
                            <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                              Operator
                            </label>
                            <select
                              value={selectedOperatorId}
                              onChange={(e) =>
                                setSelectedOperatorId(e.target.value)
                              }
                              className="w-full cursor-pointer rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none backdrop-blur-xl transition focus:border-emerald-400/40"
                            >
                              <option value="" className="bg-slate-950">
                                All operators
                              </option>
                              {operators.map((operator) => (
                                <option
                                  key={operator.id}
                                  value={operator.id}
                                  className="bg-slate-950"
                                >
                                  {operator.name} ({operator.id})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleDownloadRecords}
                          disabled={filteredTransactions.length === 0}
                          className="inline-flex cursor-pointer w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-4 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-400/15 disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2 xl:col-span-1 xl:w-auto"
                        >
                          <Download size={17} strokeWidth={1.9} />
                          Download Records
                        </button>
                      </div>

                      {(selectedFromDate ||
                        selectedToDate ||
                        receiptSearch.trim() ||
                        selectedOperatorId) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFromDate("");
                            setSelectedToDate("");
                            setReceiptSearch("");
                            setSelectedOperatorId("");
                          }}
                          className="self-start cursor-pointer rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/15 sm:self-end"
                        >
                          Clear filters
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-3xl border border-white/20 bg-white/10 shadow-xl backdrop-blur-xl">
                    <div className="hidden lg:grid grid-cols-[1fr_1fr_1.3fr_1fr_1.2fr_1fr_0.7fr] gap-2 border-b border-white/15 bg-white/10 px-4 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                      <div>Date</div>
                      <div>Time</div>
                      <div>Phone</div>
                      <div>Amount</div>
                      <div>M-Pesa Code</div>
                      <div>Status</div>
                      <div>Action</div>
                    </div>

                    <div className="max-h-[480px] overflow-y-auto">
                      {historyLoading ? (
                        <div className="flex flex-col items-center justify-center gap-3 p-12 text-white/60">
                          <Loader2 size={24} className="animate-spin text-emerald-400" />
                          <p className="text-sm font-medium">Updating history...</p>
                        </div>
                      ) : historyError ? (                        <div className="p-6 text-sm text-red-200">
                          {historyError}
                        </div>
                      ) : filteredTransactions.length === 0 ? (
                        <div className="p-6 text-sm text-white/60">
                          No transactions found.
                        </div>
                      ) : (
                        <>
                          <div className="hidden lg:block">
                            {filteredTransactions.map((item) => (
                              <div
                                key={item.id}
                                className="grid grid-cols-[1fr_1fr_1.3fr_1fr_1.2fr_1fr_0.7fr] gap-3 border-b border-white/5 px-4 py-4 text-sm text-white/85"
                              >
                                <div className="text-white/70">
                                  {item.date || "—"}
                                </div>
                                <div className="text-white/70">
                                  {item.time || "—"}
                                </div>
                                <div>{formatPhoneDisplay(item.phone)}</div>
                                <div>KES {formatAmount(item.amount)}</div>
                                <div className="font-medium text-emerald-100">
                                  {item.mpesaCode || "—"}
                                </div>
                                <div>
                                  <span
                                    className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${statusClasses(item.status)}`}
                                  >
                                    {item.status || "Pending"}
                                  </span>
                                </div>
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(item.id)}
                                    className="inline-flex cursor-pointer h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/50 transition hover:border-red-300/30 hover:bg-red-500/15 hover:text-red-200"
                                    title="Delete transaction"
                                  >
                                    <Trash2 size={15} strokeWidth={1.8} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-3 lg:hidden p-2">
                            {filteredTransactions.map((item) => (
                              <article
                                key={item.id}
                                className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm"
                              >
                                <div className="mb-1 text-xs uppercase tracking-wide text-white/50">
                                  {item.date || "—"} • {item.time || "—"}
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-white/85">
                                  <div className="text-[11px] text-white/60">
                                    Phone
                                  </div>
                                  <div>{formatPhoneDisplay(item.phone)}</div>
                                  <div className="text-[11px] text-white/60">
                                    Amount
                                  </div>
                                  <div>KES {formatAmount(item.amount)}</div>
                                  <div className="text-[11px] text-white/60">
                                    M-Pesa Code
                                  </div>
                                  <div className="font-medium text-emerald-100">
                                    {item.mpesaCode || "—"}
                                  </div>
                                  <div className="text-[11px] text-white/60">
                                    Status
                                  </div>
                                  <div>
                                    <span
                                      className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${statusClasses(item.status)}`}
                                    >
                                      {item.status || "Pending"}
                                    </span>
                                  </div>
                                  <div className="col-span-2 mt-2 flex justify-end">
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(item.id)}
                                      className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/60 transition hover:bg-red-500/20 hover:text-red-300"
                                    >
                                      🗑 Delete
                                    </button>
                                  </div>
                                </div>
                              </article>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </section>
  );
}

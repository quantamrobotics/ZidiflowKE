import {
  Calculator,
  Phone,
  Wallet,
  Loader2,
  ShieldCheck,
  AlertCircle,
  SendHorizontal,
  StickyNote,
  Printer,
  Download,
  ReceiptText,
} from "lucide-react";

export default function PaymentsView({
  activeView,
  amount,
  handleSubmit,
  hasPaymentConfig,
  loading,
  paymentFeedbackClasses,
  paymentFeedbackText,
  paymentNote,
  phone,
  receiptActionUsed,
  receiptData,
  setAmount,
  setPaymentNote,
  setPhone,
  setShowCalculator,
  onDownloadReceipt,
  onPrintReceipt,
}) {
  if (activeView !== "payments") return null;

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-slide-up">
      {/* Page Header 
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-white">Request Payment</h1>
        <p className="text-slate-400">Initiate a secure M-Pesa STK push to a customer's device.</p>
      </div>
*/}
      <div className="glass-panel overflow-hidden rounded-[2.5rem] border border-white/5 shadow-2xl">
        <div className="bg-white/[0.02] p-8 sm:p-10">
          <form onSubmit={handleSubmit} className="space-y-8">
            
            {/* Input Group: Phone & Amount */}
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  Transaction Amount (KES)
                </label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-emerald-500 font-bold">
                    KES
                  </div>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-4 pl-14 text-2xl font-black text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/[0.07] input-no-spinner"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCalculator(true)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                    title="Open Calculator"
                  >
                    <Calculator size={20} />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  Payment Note <span className="text-slate-600">(Optional)</span>
                </label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-emerald-500">
                    <StickyNote size={20} />
                  </div>
                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Invoice no, table number, order ID..."
                    className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-4 pl-12 text-base font-bold text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/[0.07]"
                  />
                </div>
                <p className="px-1 text-[11px] font-medium text-slate-500">
                  Used as the M-Pesa account reference for this request only.
                </p>
              </div>
              
              <div className="space-y-2">
                <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  Customer Phone Number
                </label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-emerald-500">
                    <Phone size={20} />
                  </div>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0712 345 678"
                    className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-4 pl-12 text-lg font-bold text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/[0.07]"
                  />
                </div>
              </div>
            </div>

            {/* Status Feedback */}
            {paymentFeedbackText && (
              <div className={`flex items-start gap-3 rounded-2xl border border-white/5 bg-white/5 p-4 text-sm font-medium ${paymentFeedbackClasses}`}>
                <div className="mt-0.5 shrink-0">
                   {paymentFeedbackClasses.includes('text-red-300') ? <AlertCircle size={18} /> : <ShieldCheck size={18} />}
                </div>
                <p className="leading-relaxed">{paymentFeedbackText}</p>
              </div>
            )}

            {receiptData && (
              <div className="rounded-[2rem] border border-emerald-500/20 bg-emerald-500/[0.03] p-4 shadow-[0_0_45px_-25px_rgba(16,185,129,0.55)]">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
                      <ReceiptText size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-black text-white">Receipt Ready</p>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                        {receiptActionUsed ? "Receipt action used" : "Print or download once"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onPrintReceipt}
                      disabled={receiptActionUsed}
                      className="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-black uppercase tracking-widest text-slate-950 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Printer size={15} /> Print
                    </button>
                    <button
                      type="button"
                      onClick={onDownloadReceipt}
                      disabled={receiptActionUsed}
                      className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-black uppercase tracking-widest text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Download size={15} /> PDF
                    </button>
                  </div>
                </div>

                <div className="relative mx-auto max-w-xs overflow-hidden rounded-sm bg-[#f8f6ef] px-6 py-7 font-mono text-slate-950 shadow-2xl">
                  <div className="pointer-events-none absolute inset-0 flex rotate-[-18deg] items-center justify-center text-5xl font-black uppercase tracking-tighter text-slate-900/[0.04]">
                    ZidiFlow
                  </div>
                  <div className="relative space-y-4">
                    <div className="text-center">
                      <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full border border-slate-900/20 text-slate-900">
                        <Wallet size={18} />
                      </div>
                      <p className="text-sm font-black uppercase tracking-widest">{receiptData.businessName}</p>
                      <p className="mt-1 text-[10px] uppercase tracking-[0.25em] text-slate-500">Payment Receipt</p>
                    </div>

                    <div className="border-y border-dashed border-slate-400/70 py-3 text-center">
                      <p className="text-[10px] uppercase tracking-widest text-slate-500">Amount Paid</p>
                      <p className="mt-1 text-2xl font-black">KES {receiptData.amount}</p>
                    </div>

                    <div className="space-y-2 text-[11px]">
                      {[
                        ["M-Pesa Code", receiptData.mpesaCode],
                        ["Reference", receiptData.reference],
                        ["Operator", receiptData.operator],
                        ["Date", receiptData.timestamp],
                      ].map(([label, value]) => (
                        <div key={label} className="flex gap-3">
                          <span className="w-24 shrink-0 uppercase tracking-wider text-slate-500">{label}</span>
                          <span className="flex-1 text-right font-bold break-words">{value}</span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-dashed border-slate-400/70 pt-3 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Thank you</p>
                      <p className="mt-1 text-[9px] uppercase tracking-[0.2em] text-slate-400">Powered by ZidiFlow</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || !hasPaymentConfig}
              className="group relative w-full overflow-hidden rounded-2xl bg-emerald-500 py-5 text-sm font-black uppercase tracking-widest text-black transition-all hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed"
            >
              <div className="relative z-10 flex items-center justify-center gap-3">
                {loading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Processing Request...
                  </>
                ) : (
                  <>
                     Send Request <SendHorizontal size={18} className="transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </div>
              {/* Subtle shine effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]" />
            </button>
          </form>
        </div>
      </div>

      {/* Security Notice */}
      <div className="flex flex-col items-center gap-4 py-4 opacity-50">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
             <ShieldCheck size={14} /> Encrypted
          </div>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
             <Wallet size={14} /> M-Pesa Direct
          </div>
        </div>
      </div>
    </div>
  );
}

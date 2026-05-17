import { Calculator, CreditCard, Loader2, Phone } from "lucide-react";

export default function PaymentsView({
  activeView,
  amount,
  handleSubmit,
  hasPaymentConfig,
  loading,
  paymentFeedbackClasses,
  paymentFeedbackText,
  phone,
  setAmount,
  setPhone,
  setShowCalculator,
  user,
}) {
  return (
                <section
                  className={`min-w-0 rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7 ${activeView === "payments" ? "" : "hidden"}`}
                >
                  <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-emerald-200">
                        Payments
                      </p>
                      <h2 className="mt-1 text-2xl font-semibold text-white">
                        Request payment
                      </h2>
                    </div>
                  </div>

                  <form className="space-y-5" onSubmit={handleSubmit}>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-white/85">
                        Payment Amount (KES)
                      </label>
                      <div className="relative">
                        <CreditCard
                          size={18}
                          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/35"
                        />
                        <input
                          type="number"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder="100"
                          className="w-full select-text rounded-2xl border border-white/10 bg-black/20 px-11 py-4 pr-14 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30 input-no-spinner"
                        />
                        <Calculator
                          size={18}
                          onClick={() => setShowCalculator(true)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-white cursor-pointer transition hover:scale-110 active:scale-95"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-white/85">
                        M-Pesa Phone Number
                      </label>
                      <div className="relative">
                        <Phone
                          size={18}
                          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/35"
                        />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="254712345678"
                          className="w-full select-text rounded-2xl border border-white/10 bg-black/20 px-11 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || !user || !hasPaymentConfig}
                      className="mt-3 flex w-full cursor-pointer items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-400 to-green-500 px-4 py-4 text-base font-semibold text-slate-950 transition hover:scale-[1.01] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 size={18} className="animate-spin" />
                          Processing...
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <CreditCard size={18} />
                          Request Payment
                        </span>
                      )}
                    </button>
                  </form>

                  {paymentFeedbackText && (
                    <p
                      className={`mt-3 text-center text-sm font-medium leading-6 ${paymentFeedbackClasses}`}
                      role="status"
                      aria-live="polite"
                    >
                      {paymentFeedbackText}
                    </p>
                  )}
                </section>
  );
}

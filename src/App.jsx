import { useState } from "react";
/*eslint-disable no-unused-vars*/
export default function MpesaDemoLanding() {
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("Waiting for backend connection");
  const [messageType, setMessageType] = useState("idle");

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setMessageType("idle");

    if (!phone || !amount) {
      setMessageType("error");
      setMessage("Please enter both phone number and amount.");
      return;
    }

    try {
      setLoading(true);
      setMessage("Sending payment prompt...");

      const response = await fetch("https://zidiflowke.onrender.com/stkpush", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phone,
          amount: Number(amount),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.details?.errorMessage ||
            data?.details?.error ||
            data?.error ||
            "Failed to send payment prompt.",
        );
      }

      const checkoutRequestID = data.checkoutRequestID;

      setMessageType("idle");
      setMessage("Waiting for payment confirmation...");

      const interval = setInterval(async () => {
        try {
          const statusResponse = await fetch(
            `https://zidiflowke.onrender.com/status/${checkoutRequestID}`,
          );

          const rawText = await statusResponse.text();
          console.log("STATUS RAW RESPONSE:", rawText);

          let statusData;
          try {
            statusData = JSON.parse(rawText);
          } catch (err) {
            throw new Error(
              `Status endpoint did not return JSON. Raw response: ${rawText.slice(0, 200)}`,
            );
          }

          if (!statusResponse.ok) {
            throw new Error(
              statusData?.error || "Failed to fetch payment status.",
            );
          }

          if (statusData.status === "Complete") {
                clearInterval(interval);
                setLoading(false);
                setMessageType("success");
                setMessage(
                  `Payment successful. Receipt: ${statusData.mpesaCode || "N/A"}`
                );
              }

              if (statusData.status === "Cancelled") {
                clearInterval(interval);
                setLoading(false);
                setMessageType("error");
                setMessage("Payment cancelled.");
              }
        } catch (err) {
          clearInterval(interval);
          setLoading(false);
          setMessageType("error");
          setMessage(err.message);
        }
      }, 3000);
    } catch (error) {
      setLoading(false);
      setMessageType("error");
      setMessage(error.message || "Something went wrong.");
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(34,197,94,0.18),_transparent_35%),linear-gradient(135deg,#04130a_0%,#071d10_45%,#0c2a18_100%)] text-white">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-6 py-8 lg:px-10">
        <header className="flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium tracking-[0.2em] text-emerald-200 uppercase backdrop-blur">
              STK Push Demo
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">
              M-Pesa Payment Prompt
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-50/80 sm:text-base">
              A clean, modern React app for testing a simple STK push flow with
              just two inputs: customer phone number and amount.
            </p>
          </div>

          <div className="hidden rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-emerald-100/80 backdrop-blur lg:block">
            React + Firebase Hosting
          </div>
        </header>

        <main className="grid flex-1 items-center gap-8 py-10 lg:grid-cols-[1.1fr_0.9fr] lg:py-14">
          <section className="space-y-8">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm text-emerald-200">
                Elegant test interface for demo payments
              </div>

              <div>
                <h2 className="max-w-3xl text-4xl font-semibold leading-tight sm:text-6xl">
                  Prompt customers to pay in a way that feels polished.
                </h2>
                <p className="mt-5 max-w-2xl text-base leading-7 text-white/70 sm:text-lg">
                  This version keeps the experience simple while preparing the
                  frontend for a secure backend STK push integration.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  title: "Simple flow",
                  desc: "Only phone number and amount for the first version.",
                },
                {
                  title: "Modern design",
                  desc: "Glassmorphism cards, soft gradients, and smooth spacing.",
                },
                {
                  title: "Secure next step",
                  desc: "Frontend sends data to a backend without exposing secrets.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-2xl shadow-black/20 backdrop-blur-xl"
                >
                  <h3 className="text-lg font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-white/65">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="relative">
            <div className="absolute inset-0 -z-10 rounded-[2rem] bg-emerald-400/20 blur-3xl" />
            <div className="rounded-[2rem] border border-white/10 bg-white/10 p-6 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-8">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-emerald-200">
                    Demo payment form
                  </p>
                  <h3 className="mt-1 text-2xl font-semibold text-white">
                    Request STK Push
                  </h3>
                </div>
                <div className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-100">
                  Sandbox flow
                </div>
              </div>

              <form className="space-y-5" onSubmit={handleSubmit}>
                <div>
                  <label className="mb-2 block text-sm font-medium text-white/85">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 254712345678"
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/35 outline-none ring-0 transition focus:border-emerald-400/50 focus:bg-black/30"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-white/85">
                    Amount (KES)
                  </label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 100"
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/35 outline-none ring-0 transition focus:border-emerald-400/50 focus:bg-black/30"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-green-500 px-4 py-4 text-base font-semibold text-slate-950 transition hover:scale-[1.01] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? "Sending..." : "Send Payment Prompt"}
                </button>
              </form>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                    Status
                  </p>
                  <p
                    className={`mt-2 text-sm ${
                      messageType === "error"
                        ? "text-red-300"
                        : messageType === "success"
                          ? "text-emerald-300"
                          : "text-white/80"
                    }`}
                  >
                    {message}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                    Use case
                  </p>
                  <p className="mt-2 text-sm text-white/80">
                    Ideal for sandbox collections and payment demos
                  </p>
                </div>
              </div>
            </div>
          </section>
        </main>

        <footer className="flex flex-col gap-3 border-t border-white/10 pt-6 text-sm text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Built with React and prepared for Firebase-powered backend
            integration.
          </p>
          <p>Next step: connect this form to a secure STK push endpoint.</p>
        </footer>
      </div>
    </div>
  );
}

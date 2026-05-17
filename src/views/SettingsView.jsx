import { Pencil } from "lucide-react";

export default function SettingsView({
  activeView,
  formatDateTimeLabel,
  handleSaveSettings,
  handleTestSettings,
  hasPaymentConfig,
  mpesaSettings,
  mpesaSettingsMeta,
  setShowSettingsPanel,
  settingsLoading,
  settingsMessage,
  settingsSaving,
  settingsTesting,
  showSettingsPanel,
  updateMpesaField,
  user,
  ...componentProps
}) {
  const Spinner = componentProps.Spinner;

  return (
                <section
                  className={`min-w-0 rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7 ${activeView === "settings" ? "" : "hidden"}`}
                >
                  <div className="mb-6">
                    <p className="text-sm font-medium text-emerald-200">
                      Settings
                    </p>
                    <h2 className="mt-1 text-2xl font-semibold text-white">
                      Payment setup
                    </h2>
                  </div>

                  {user ? (
                    <div className="space-y-5">
                      {!showSettingsPanel ? (
                        <div className="relative rounded-2xl border border-white/10 bg-black/20 p-5">
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-4">
                              <div>
                                <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                                  Status
                                </p>
                                <p
                                  className={`mt-1 text-sm font-semibold ${
                                    hasPaymentConfig
                                      ? "text-emerald-400"
                                      : "text-amber-400"
                                  }`}
                                >
                                  {hasPaymentConfig
                                    ? "Configured"
                                    : "Needs setup"}
                                </p>
                              </div>

                              <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                                    Business Name
                                  </p>
                                  <p className="mt-1 text-sm text-white/85">
                                    {mpesaSettings.businessName || "—"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                                    Paybill / Till No.
                                  </p>
                                  <p className="mt-1 text-sm text-white/85">
                                    {mpesaSettings.shortcode || "—"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                                    Account Reference
                                  </p>
                                  <p className="mt-1 text-sm text-white/85">
                                    {mpesaSettings.defaultAccountReference ||
                                      "—"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                                    Payment Description
                                  </p>
                                  <p className="mt-1 text-sm text-white/85">
                                    {mpesaSettings.defaultTransactionDesc ||
                                      "—"}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <button
                              onClick={() => setShowSettingsPanel(true)}
                              className="inline-flex cursor-pointer h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/60 transition hover:bg-white/10 hover:text-white"
                              title="Edit settings"
                            >
                              <Pencil size={18} strokeWidth={1.8} />
                            </button>
                          </div>

                          <div className="mt-6 border-t border-white/5 pt-4">
                            <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                              Last test
                            </p>
                            <p className="mt-2 text-sm text-white/85">
                              {formatDateTimeLabel(
                                mpesaSettingsMeta.lastTestedAt,
                              )}
                            </p>
                            {mpesaSettingsMeta.lastTestMessage && (
                              <p
                                className={`mt-1 text-xs ${
                                  mpesaSettingsMeta.lastTestStatus === "success"
                                    ? "text-emerald-400/80"
                                    : "text-red-400/80"
                                }`}
                              >
                                {mpesaSettingsMeta.lastTestMessage}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <label className="mb-2 block text-sm font-medium text-white/85">
                                Business Name
                              </label>
                              <input
                                type="text"
                                value={mpesaSettings.businessName}
                                onChange={(e) =>
                                  updateMpesaField(
                                    "businessName",
                                    e.target.value,
                                  )
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
                                }
                                placeholder="ZidiFlow Limited"
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-sm font-medium text-white/85">
                                Environment
                              </label>
                              <select
                                value={mpesaSettings.environment}
                                onChange={(e) =>
                                  updateMpesaField(
                                    "environment",
                                    e.target.value,
                                  )
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
                                }
                                className="w-full cursor-pointer rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                              >
                                <option
                                  value="production"
                                  className="bg-slate-950"
                                >
                                  Production (Live)
                                </option>
                                <option
                                  value="sandbox"
                                  className="bg-slate-950"
                                >
                                  Sandbox (Test)
                                </option>
                              </select>
                            </div>

                            <div>
                              <label className="mb-2 block text-sm font-medium text-white/85">
                                Shortcode
                              </label>
                              <input
                                type="text"
                                value={mpesaSettings.shortcode}
                                onChange={(e) =>
                                  updateMpesaField("shortcode", e.target.value)
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
                                }
                                placeholder="174379"
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-sm font-medium text-white/85">
                                Consumer Key
                              </label>
                              <input
                                type="text"
                                value={mpesaSettings.consumerKey}
                                onChange={(e) =>
                                  updateMpesaField(
                                    "consumerKey",
                                    e.target.value,
                                  )
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
                                }
                                placeholder="Consumer Key"
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-sm font-medium text-white/85">
                                Consumer Secret
                              </label>
                              <input
                                type="password"
                                value={mpesaSettings.consumerSecret}
                                onChange={(e) =>
                                  updateMpesaField(
                                    "consumerSecret",
                                    e.target.value,
                                  )
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
                                }
                                placeholder={
                                  mpesaSettingsMeta.hasConsumerSecret
                                    ? "Saved securely. Enter only to replace."
                                    : "Consumer Secret"
                                }
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-sm font-medium text-white/85">
                                LNM Passkey
                              </label>
                              <input
                                type="password"
                                value={mpesaSettings.passkey}
                                onChange={(e) =>
                                  updateMpesaField("passkey", e.target.value)
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
                                }
                                placeholder={
                                  mpesaSettingsMeta.hasPasskey
                                    ? "Saved securely. Enter only to replace."
                                    : "LNM Passkey"
                                }
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-sm font-medium text-white/85">
                                Default Account Reference
                              </label>
                              <input
                                type="text"
                                value={mpesaSettings.defaultAccountReference}
                                onChange={(e) =>
                                  updateMpesaField(
                                    "defaultAccountReference",
                                    e.target.value,
                                  )
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
                                }
                                placeholder="Invoice / Business reference"
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-sm font-medium text-white/85">
                                Default Transaction Description
                              </label>
                              <input
                                type="text"
                                value={mpesaSettings.defaultTransactionDesc}
                                onChange={(e) =>
                                  updateMpesaField(
                                    "defaultTransactionDesc",
                                    e.target.value,
                                  )
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
                                }
                                placeholder="Customer payment"
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                              />
                            </div>
                          </div>

                          <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/75">
                            Paste your Daraja app credentials here. Use
                            `Production` for live money and `Sandbox` while
                            testing.
                          </div>

                          {settingsMessage && (
                            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/80">
                              {settingsMessage}
                            </div>
                          )}

                          <div className="flex flex-col gap-3 sm:flex-row">
                            <button
                              type="button"
                              onClick={handleSaveSettings}
                              disabled={
                                settingsLoading ||
                                settingsSaving ||
                                settingsTesting
                              }
                              className="flex-1 cursor-pointer rounded-2xl bg-white px-4 py-4 text-sm font-semibold text-slate-900 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-70"
                            >
                              {settingsSaving ? (
                                <span className="inline-flex items-center gap-2">
                                  <Spinner />
                                  Saving...
                                </span>
                              ) : (
                                "Save Settings"
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={handleTestSettings}
                              disabled={
                                settingsLoading ||
                                settingsSaving ||
                                settingsTesting
                              }
                              className="flex-1 cursor-pointer rounded-2xl border border-white/20 bg-white/10 px-4 py-4 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-70"
                            >
                              {settingsTesting ? (
                                <span className="inline-flex items-center gap-2">
                                  <Spinner />
                                  Testing...
                                </span>
                              ) : (
                                "Test Connection"
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowSettingsPanel(false)}
                              disabled={
                                settingsLoading ||
                                settingsSaving ||
                                settingsTesting
                              }
                              className="flex-1 cursor-pointer rounded-2xl border border-white/20 bg-white/10 px-4 py-4 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-70"
                            >
                              Cancel
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-white/10 bg-black/20 p-5 text-sm leading-7 text-white/75">
                      Log in to save and test your M-Pesa credentials.
                    </div>
                  )}
                </section>
  );
}

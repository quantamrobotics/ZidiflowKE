import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  BrowserMultiFormatReader,
  DecodeHintType,
  BarcodeFormat,
} from "@zxing/library";
import { X, ScanLine, Camera, CameraOff, Zap, AlertCircle, CheckCircle2 } from "lucide-react";

/* ─────────────────────────────────────────────────────────────────────────────
   OPTIMIZED ZXING CONFIGURATION
   – Only 1D retail formats: saves CPU by skipping 2D / industrial codes[cite: 1].
   – EAN_13 : standard retail (Europe / Kenya)[cite: 1]
   – UPC_A  : North American retail (widely printed)[cite: 1]
   – CODE_128: logistics / GS1 / warehouse barcodes[cite: 1]
────────────────────────────────────────────────────────────────────────────── */
const RETAIL_HINTS = (() => {
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.UPC_A,
    BarcodeFormat.CODE_128,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true); // Faster per-frame on mobile[cite: 1]
  return hints;
})();

const SCAN_THROTTLE_MS = 2000; // Ignore duplicate scans within 2 seconds[cite: 1]
const AUTO_CLOSE_DELAY_MS = 900; // Time before auto-close in inventory mode[cite: 1]

/* ── Beep audio singleton ────────────────────────────────────────────────── */
let beepAudio = null;
function playBeep() {
  try {
    if (!beepAudio) {
      beepAudio = new Audio("/scan_beep.mp3");
      beepAudio.preload = "auto";
    }
    beepAudio.currentTime = 0;
    beepAudio.play().catch(() => { /* Autoplay blocked – silent fail[cite: 1] */ });
  } catch {
    /* ignore[cite: 1] */
  }
}

export default function BarcodeScanner({ isOpen, onClose, onScan, inventory = [], autoClose = false }) {
  const videoRef = useRef(null);
  const readerRef = useRef(null);
  const lastScanRef = useRef({ text: null, ts: 0 }); 
  const streamRef = useRef(null);
  const autoCloseTimerRef = useRef(null);

  const [status, setStatus] = useState("idle"); 
  const [errorMsg, setErrorMsg] = useState("");
  const [lastScanned, setLastScanned] = useState(null); 
  const [flashOn, setFlashOn] = useState(false);
  const [hasFlash, setHasFlash] = useState(false);
  const [scanPulse, setScanPulse] = useState(false);

  /* ── Resolve item name from scanned barcode ─────────────────────────── */
  const resolveItemName = useCallback((rawText) => {
    if (!inventory || inventory.length === 0) return null;
    const q = rawText.trim().toLowerCase();
    const match = inventory.find(
      (item) =>
        item.sku?.toLowerCase() === q ||
        item.sku?.toLowerCase().includes(q) ||
        item.name?.toLowerCase() === q
    );
    return match?.name ?? null;
  }, [inventory]);

  /* ── Torch / Flash helper ─────────────────────────────────────────────── */
  const toggleFlash = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !flashOn }] });
      setFlashOn((f) => !f);
    } catch {
      /* Flash not supported – silently ignore[cite: 1] */
    }
  }, [flashOn]);

  /* ── Stop camera ────────────────────────────────────────────────────── */
  const stopCamera = useCallback(() => {
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
    try { readerRef.current?.reset(); } catch { /* ignore[cite: 1] */ }
    readerRef.current = null;

    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setStatus("idle");
    setFlashOn(false);
    setLastScanned(null);
    lastScanRef.current = { text: null, ts: 0 };
  }, []);

  /* ── Shared Scan Processing Logic ───────────────────────────────────── */
  const processScanResult = useCallback((text) => {
    const now = Date.now();

    /* THROTTLE GUARD: drop duplicate scans[cite: 1] */
    if (
      text === lastScanRef.current.text &&
      now - lastScanRef.current.ts < SCAN_THROTTLE_MS
    ) {
      return;
    }
    lastScanRef.current = { text, ts: now };

    playBeep();
    const itemName = resolveItemName(text);

    setLastScanned({ raw: text, name: itemName });
    setScanPulse(true);
    setTimeout(() => setScanPulse(false), 600);

    onScan(text);

    /* Auto-close in inventory "Add Item" mode[cite: 1] */
    if (autoClose) {
      autoCloseTimerRef.current = setTimeout(() => {
        stopCamera();
        onClose();
      }, AUTO_CLOSE_DELAY_MS);
    }
  }, [autoClose, onClose, onScan, resolveItemName, stopCamera]);

  /* ── Start camera ───────────────────────────────────────────────────── */
  const startCamera = useCallback(async () => {
    setStatus("starting");
    setErrorMsg("");

    try {
      /* Request back-facing camera with continuous autofocus */
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
          advanced: [{ focusMode: "continuous" }] 
        },
      });

      streamRef.current = stream;

      const track = stream.getVideoTracks()[0];
      const capabilities = track?.getCapabilities?.() ?? {};
      setHasFlash(!!capabilities.torch);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // ── HYBRID DETECTION ENGINE ──

      // 1. Check for Native Machine Learning Support (Android Chrome)
      if ('BarcodeDetector' in window) {
        const barcodeDetector = new window.BarcodeDetector({
          formats: ['ean_13', 'upc_a', 'code_128']
        });

        const detectLoop = async () => {
          if (!streamRef.current || !videoRef.current) return; 
          
          try {
            const barcodes = await barcodeDetector.detect(videoRef.current);
            if (barcodes.length > 0) {
              processScanResult(barcodes[0].rawValue);
            }
          } catch (err) {
            /* ignore frame errors */
          }
          requestAnimationFrame(detectLoop);
        };
        
        detectLoop();
        setStatus("active");
      } 
      // 2. Fallback to ZXing (iOS / PC / Unsupported Browsers)
      else {
        const reader = new BrowserMultiFormatReader(RETAIL_HINTS);
        readerRef.current = reader;

        reader.decodeFromStream(stream, videoRef.current, (result, err) => {
          if (!result) return;
          processScanResult(result.getText());
        });
        setStatus("active");
      }

    } catch (err) {
      console.error("Camera error:", err);
      let msg = "Camera access denied or unavailable.";
      if (err.name === "NotAllowedError") msg = "Camera permission denied. Please allow camera access and try again.";
      else if (err.name === "NotFoundError") msg = "No camera found on this device.";
      else if (err.name === "NotReadableError") msg = "Camera is in use by another app. Close it and try again.";
      setErrorMsg(msg);
      setStatus("error");
    }
  }, [processScanResult]);

  /* ── Lifecycle: open / close modal ──────────────────────────────────── */
  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera(); 
  }, [isOpen]); 

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  if (!isOpen) return null;

  const scanDisplayName = lastScanned?.name ?? lastScanned?.raw ?? null;
  const scanFoundItem = Boolean(lastScanned?.name);

  // Note: The UI return block remains exactly the same as your original implementation. 
  // It is omitted here to save space, but you should keep your existing <div className="fixed inset-0..."> block.
  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center"
      style={{ background: "rgba(0,0,0,0.92)", backdropFilter: "blur(20px)" }}
    >
      {/* ── Modal Container ─────────────────────────────────────────────── */}
      <div
        className="relative w-full max-w-sm mx-4 sm:mx-auto flex flex-col rounded-[2rem] overflow-hidden shadow-2xl"
        style={{
          background: "linear-gradient(160deg,#0a1410 0%,#060b08 100%)",
          border: "1px solid rgba(16,185,129,0.15)",
        }}
      >
        {/* ── Header ─────────────────────────────────────────────────── */}
        <div
          className="flex items-center justify-between px-6 pt-5 pb-4"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.2)" }}
            >
              <ScanLine size={18} className="text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-black text-white tracking-wide">
                {autoClose ? "Scan SKU / Barcode" : "Barcode Scanner"}
              </p>
              <p className="text-[10px] font-semibold text-slate-500 mt-0.5 uppercase tracking-widest">
                {status === "active"
                  ? autoClose ? "Scan once to fill SKU field" : "Scanning…"
                  : status === "starting" ? "Starting camera…"
                  : status === "error" ? "Error"
                  : "Ready"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Flash toggle – only if device supports it */}
            {hasFlash && status === "active" && (
              <button
                onClick={toggleFlash}
                title="Toggle flash"
                className="w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200"
                style={{
                  background: flashOn ? "rgba(16,185,129,0.2)" : "rgba(255,255,255,0.05)",
                  border: flashOn ? "1px solid rgba(16,185,129,0.4)" : "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <Zap size={16} className={flashOn ? "text-emerald-400" : "text-slate-400"} />
              </button>
            )}

            {/* Close */}
            <button
              onClick={handleClose}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-white transition-colors"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.06)" }}
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* ── Viewfinder / Camera ─────────────────────────────────────── */}
        <div className="relative w-full bg-black" style={{ aspectRatio: "1 / 1" }}>
          {/* Live video */}
          <video
            ref={videoRef}
            className="absolute inset-0 w-full h-full object-cover"
            playsInline
            muted
            autoPlay
            style={{ display: status === "active" ? "block" : "none" }}
          />

          {/* Loading / error overlays */}
          {(status === "idle" || status === "starting") && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
                style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.15)" }}>
                <Camera size={26} className="text-emerald-400 animate-pulse" />
              </div>
              <p className="text-sm font-semibold text-slate-400">Starting camera…</p>
            </div>
          )}

          {status === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
                style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
                <CameraOff size={26} className="text-red-400" />
              </div>
              <div>
                <p className="text-sm font-bold text-white mb-1">Camera Error</p>
                <p className="text-xs text-slate-400 leading-relaxed">{errorMsg}</p>
              </div>
              <button
                onClick={startCamera}
                className="mt-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest text-black transition-all active:scale-95"
                style={{ background: "linear-gradient(135deg,#10b981,#059669)" }}
              >
                Retry
              </button>
            </div>
          )}

          {/* ── Scan Frame Overlay ─────────────────────────────────────── */}
          {status === "active" && (
            <>
              {/* Dark vignette */}
              <div className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    "radial-gradient(ellipse 60% 60% at 50% 50%, transparent 40%, rgba(0,0,0,0.55) 100%)",
                }}>
              </div>

              {/* Scan box – wide & narrow for 1D barcodes */}
              <div
                className="absolute pointer-events-none"
                style={{
                  top: "50%", left: "50%",
                  transform: "translate(-50%, -50%)",
                  width: "78%",
                  height: "28%",
                }}
              >
                {/* Corner brackets */}
                {[
                  { top: 0, left: 0, borderTop: true, borderLeft: true },
                  { top: 0, right: 0, borderTop: true, borderRight: true },
                  { bottom: 0, left: 0, borderBottom: true, borderLeft: true },
                  { bottom: 0, right: 0, borderBottom: true, borderRight: true },
                ].map((corner, i) => (
                  <div
                    key={i}
                    className="absolute w-7 h-7"
                    style={{
                      ...corner,
                      borderWidth: "3px",
                      borderStyle: "solid",
                      borderColor: "transparent",
                      borderTopColor: corner.borderTop ? (scanPulse ? "#34d399" : "#10b981") : "transparent",
                      borderLeftColor: corner.borderLeft ? (scanPulse ? "#34d399" : "#10b981") : "transparent",
                      borderBottomColor: corner.borderBottom ? (scanPulse ? "#34d399" : "#10b981") : "transparent",
                      borderRightColor: corner.borderRight ? (scanPulse ? "#34d399" : "#10b981") : "transparent",
                      borderTopLeftRadius: (corner.borderTop && corner.borderLeft) ? "6px" : 0,
                      borderTopRightRadius: (corner.borderTop && corner.borderRight) ? "6px" : 0,
                      borderBottomLeftRadius: (corner.borderBottom && corner.borderLeft) ? "6px" : 0,
                      borderBottomRightRadius: (corner.borderBottom && corner.borderRight) ? "6px" : 0,
                      transition: "border-color 0.15s ease",
                    }}
                  />
                ))}

                {/* Animated scan line */}
                <div
                  className="absolute left-0 right-0"
                  style={{ top: "50%", transform: "translateY(-50%)" }}
                >
                  <div
                    className="h-0.5 w-full rounded-full"
                    style={{
                      background: scanPulse
                        ? "rgba(16,185,129,1)"
                        : "rgba(16,185,129,0.7)",
                      boxShadow: scanPulse
                        ? "0 0 16px 4px rgba(16,185,129,0.9), 0 0 40px 8px rgba(16,185,129,0.4)"
                        : "0 0 8px 2px rgba(16,185,129,0.5)",
                      transition: "all 0.2s ease",
                      animation: scanPulse ? "none" : "scanSweep 2s ease-in-out infinite",
                    }}
                  />
                </div>
              </div>

              {/* ── Success flash overlay ──────────────────────────────── */}
              {scanPulse && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: "rgba(16,185,129,0.12)",
                    animation: "flashFade 0.5s ease-out forwards",
                  }}
                />
              )}
            </>
          )}
        </div>

        {/* ── Bottom: Last Scanned & actions ────────────────────────────── */}
        <div className="px-5 py-4 space-y-3">
          {/* Last scan result */}
          {scanDisplayName ? (
            <div
              className="flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-300"
              style={{
                background: scanFoundItem
                  ? "rgba(16,185,129,0.1)"
                  : "rgba(234,179,8,0.08)",
                border: scanFoundItem
                  ? "1px solid rgba(16,185,129,0.25)"
                  : "1px solid rgba(234,179,8,0.25)",
              }}
            >
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{
                  background: scanFoundItem
                    ? "rgba(16,185,129,0.15)"
                    : "rgba(234,179,8,0.12)",
                }}
              >
                {scanFoundItem
                  ? <CheckCircle2 size={14} className="text-emerald-400" />
                  : <ScanLine size={14} className="text-yellow-400" />
                }
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-[10px] font-bold uppercase tracking-widest ${scanFoundItem ? "text-emerald-500/70" : "text-yellow-500/70"}`}>
                  {scanFoundItem ? "Item Found" : "Unknown Barcode"}
                </p>
                <p className="text-sm font-black text-white truncate">
                  {scanDisplayName}
                </p>
                {/* Show raw barcode beneath the item name when resolved */}
                {scanFoundItem && lastScanned?.raw && (
                  <p className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">
                    {lastScanned.raw}
                  </p>
                )}
              </div>
              {autoClose && (
                <p className="text-[9px] text-slate-500 shrink-0">Closing…</p>
              )}
            </div>
          ) : (
            <div
              className="flex items-center gap-3 px-4 py-3 rounded-2xl"
              style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)" }}
            >
              <AlertCircle size={15} className="text-slate-500 flex-shrink-0" />
              <p className="text-xs text-slate-500 leading-relaxed">
                {autoClose
                  ? "Point at the product barcode — it fills the SKU field automatically."
                  : "Point the camera at a product barcode. It scans automatically."}
              </p>
            </div>
          )}

          {/* Done button — hidden in autoClose mode after scan (it closes itself) */}
          {!autoClose && (
            <button
              onClick={handleClose}
              className="w-full py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-300 transition-all active:scale-95"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              Done Scanning
            </button>
          )}

          {autoClose && (
            <button
              onClick={handleClose}
              className="w-full py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-400 transition-all active:scale-95"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* ── Keyframe styles injected inline ─────────────────────────────── */}
      <style>{`
        @keyframes scanSweep {
          0%   { transform: translateY(-120%); opacity: 0.5; }
          50%  { transform: translateY(0%);    opacity: 1;   }
          100% { transform: translateY(120%);  opacity: 0.5; }
        }
        @keyframes flashFade {
          0%   { opacity: 1; }
          100% { opacity: 0; }
        }
      `}</style>
    </div>
  );
}
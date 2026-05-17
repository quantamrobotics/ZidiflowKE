import { useCallback, useEffect, useState } from "react";
import { Calculator, X } from "lucide-react";

export default function CalculatorModal({ onClose, onDone }) {
  const [display, setDisplay] = useState("0");
  const [expression, setExpression] = useState("");
  const [lastResult, setLastResult] = useState(null);

  const evaluateExpression = (expr) => {
    // Simple expression evaluator for basic operations
    // Replace operators with spaces for splitting
    const sanitized = expr.replace(/([+\-*/])/g, " $1 ");
    const tokens = sanitized.trim().split(/\s+/);

    let result = parseFloat(tokens[0]);
    for (let i = 1; i < tokens.length; i += 2) {
      const operator = tokens[i];
      const operand = parseFloat(tokens[i + 1]);

      switch (operator) {
        case "+":
          result += operand;
          break;
        case "-":
          result -= operand;
          break;
        case "*":
          result *= operand;
          break;
        case "/":
          if (operand === 0) throw new Error("Division by zero");
          result /= operand;
          break;
        default:
          throw new Error("Invalid operator");
      }
    }
    return result;
  };

  const handleEvaluate = useCallback(() => {
    try {
      const result = evaluateExpression(expression + display);
      setDisplay(result.toString());
      setLastResult(result);
      setExpression("");
      return result;
    } catch {
      setDisplay("Error");
      setExpression("");
      return null;
    }
  }, [display, expression]);

  const handleButtonClick = useCallback(
    (value) => {
      if (value === "C") {
        setDisplay("0");
        setExpression("");
        setLastResult(null);
      } else if (value === "DEL") {
        // Delete last character
        if (display.length > 1) {
          setDisplay(display.slice(0, -1));
        } else {
          setDisplay("0");
        }
      } else if (value === "=") {
        handleEvaluate();
      } else if (value === "Done") {
        if (display !== "Error") {
          const hasOperator = /[+\-*/]/.test(expression + display);
          if (hasOperator) {
            const result = handleEvaluate();
            if (result !== null) {
              onDone(result.toString());
            }
          } else if (lastResult !== null) {
            onDone(lastResult.toString());
          } else {
            onDone(display);
          }
        }
      } else {
        if (display === "0" || display === "Error") {
          setDisplay(value);
        } else {
          setDisplay(display + value);
        }
      }
    },
    [expression, display, lastResult, onDone, handleEvaluate],
  );

  // Keyboard support
  useEffect(() => {
    const handleKeyDown = (event) => {
      const key = event.key;

      // Prevent default behavior for calculator keys
      if (
        [
          "0",
          "1",
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9",
          "+",
          "-",
          "*",
          "/",
          ".",
          "=",
          "Enter",
          "Escape",
          "Backspace",
          "c",
          "C",
        ].includes(key)
      ) {
        event.preventDefault();
      }

      if (key >= "0" && key <= "9") {
        handleButtonClick(key);
      } else if (key === "+" || key === "-" || key === "*" || key === "/") {
        handleButtonClick(key);
      } else if (key === ".") {
        handleButtonClick(".");
      } else if (key === "Enter" || key === "=") {
        handleButtonClick("=");
      } else if (key === "Escape") {
        onClose();
      } else if (key === "Backspace") {
        // Clear last character
        if (display.length > 1) {
          setDisplay(display.slice(0, -1));
        } else {
          setDisplay("0");
        }
      } else if (key === "c" || key === "C") {
        handleButtonClick("C");
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [display, onClose, handleButtonClick]);

  const buttons = [
    "7",
    "8",
    "9",
    "/",
    "4",
    "5",
    "6",
    "*",
    "1",
    "2",
    "3",
    "-",
    "0",
    ".",
    "=",
    "+",
    "C",
    "DEL",
    "Done",
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 px-4 py-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calculator-title"
    >
      <div className="w-full max-w-sm rounded-[1.75rem] border border-white/15 bg-[#082014]/95 p-5 shadow-2xl shadow-black/40">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-300/25 bg-emerald-300/10 text-emerald-100">
              <Calculator size={20} strokeWidth={1.8} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-200/75">
                Cost Calculator
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex cursor-pointer h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white/70 transition hover:bg-white/15 hover:text-white"
            aria-label="Close calculator"
          >
            <X size={18} strokeWidth={1.8} />
          </button>
        </div>

        <div className="mb-4 flex h-16 items-center justify-end overflow-hidden rounded-2xl border border-white/10 bg-black/20 px-4">
          <div
            className={`text-right font-mono text-white transition-all duration-200 ${
              display.length > 20
                ? "text-xs"
                : display.length > 16
                  ? "text-sm"
                  : display.length > 12
                    ? "text-lg"
                    : "text-2xl"
            }`}
          >
            {display}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {buttons.map((btn) => (
            <button
              key={btn}
              onClick={() => handleButtonClick(btn)}
              className={`rounded-xl py-3 text-center font-semibold transition ${
                btn === "Done"
                  ? "bg-gradient-to-r from-emerald-400 to-green-500 text-slate-950 hover:scale-[1.01] active:scale-[0.99]"
                  : btn === "C"
                    ? "bg-red-500/20 text-red-100 border border-red-500/30 hover:bg-red-500/30"
                    : btn === "DEL"
                      ? "bg-orange-500/20 text-orange-100 border border-orange-500/30 hover:bg-orange-500/30"
                      : btn === "="
                        ? "bg-emerald-500/20 text-emerald-100 border border-emerald-500/30 hover:bg-emerald-500/30"
                        : "bg-white/10 text-white hover:bg-white/15 border border-white/10"
              }`}
            >
              {btn}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Calculator, X, ChevronLeft, Delete } from "lucide-react";

export default function CalculatorModal({ onClose, onDone }) {
  const [display, setDisplay] = useState("0");
  const [expression, setExpression] = useState("");
  const [lastResult, setLastResult] = useState(null);

  const evaluateExpression = (expr) => {
    // Map visual operators to math operators
    const mathExpr = expr.replace(/÷/g, "/").replace(/x/g, "*");
    const sanitized = mathExpr.replace(/([+\-*/])/g, " $1 ");
    const tokens = sanitized.trim().split(/\s+/);

    let result = parseFloat(tokens[0]);
    for (let i = 1; i < tokens.length; i += 2) {
      const operator = tokens[i];
      const operand = parseFloat(tokens[i + 1]);

      switch (operator) {
        case "+": result += operand; break;
        case "-": result -= operand; break;
        case "*": result *= operand; break;
        case "/":
          if (operand === 0) throw new Error("Div/0");
          result /= operand;
          break;
        default: throw new Error("Invalid");
      }
    }
    return result;
  };

  const handleEvaluate = useCallback(() => {
    try {
      const result = evaluateExpression(expression + display);
      const formattedResult = result.toFixed(2);
      setDisplay(formattedResult);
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
        if (display.length > 1) {
          setDisplay(display.slice(0, -1));
        } else {
          setDisplay("0");
        }
      } else if (value === "=") {
        handleEvaluate();
      } else if (value === "Done") {
        if (display !== "Error") {
          const hasOperator = /[+\-*/x÷]/.test(expression + display);
          if (hasOperator) {
            const result = handleEvaluate();
            if (result !== null) onDone(result.toString());
          } else if (lastResult !== null) {
            onDone(lastResult.toString());
          } else {
            onDone(display);
          }
        }
      } else if (["+", "-", "x", "÷"].includes(value)) {
        if (display === "0" && expression !== "") {
          // Change the last operator
          setExpression(expression.slice(0, -1) + value);
        } else {
          setExpression(expression + display + value);
          setDisplay("0");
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

  useEffect(() => {
    const handleKeyDown = (e) => {
      const key = e.key;
      if (["0","1","2","3","4","5","6","7","8","9","+","-","*","/",".","=","Enter","Escape","Backspace","c","C"].includes(key)) {
        e.preventDefault();
      }
      if (key >= "0" && key <= "9") handleButtonClick(key);
      else if (key === "+") handleButtonClick("+");
      else if (key === "-") handleButtonClick("-");
      else if (key === "*") handleButtonClick("x");
      else if (key === "/") handleButtonClick("÷");
      else if (key === ".") handleButtonClick(".");
      else if (key === "Enter" || key === "=") handleButtonClick("=");
      else if (key === "Escape") onClose();
      else if (key === "Backspace") handleButtonClick("DEL");
      else if (key === "c" || key === "C") handleButtonClick("C");
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [display, onClose, handleButtonClick]);

  const buttons = [
    { label: "C", type: "clear" },
    { label: "÷", type: "operator" },
    { label: "x", type: "operator" },
    { label: "DEL", type: "delete", icon: <Delete size={18} /> },
    { label: "7", type: "number" },
    { label: "8", type: "number" },
    { label: "9", type: "number" },
    { label: "-", type: "operator" },
    { label: "4", type: "number" },
    { label: "5", type: "number" },
    { label: "6", type: "number" },
    { label: "+", type: "operator" },
    { label: "1", type: "number" },
    { label: "2", type: "number" },
    { label: "3", type: "number" },
    { label: "=", type: "eval" },
    { label: "0", type: "number", span: 2 },
    { label: ".", type: "number" },
    { label: "Done", type: "done" },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-[340px] rounded-[2rem] border border-white/10 p-6 shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <Calculator size={16} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500/70">Cost Calculator</span>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Display */}
        <div className="mb-6 space-y-1 rounded-3xl bg-black/40 border border-white/5 p-6 text-right overflow-hidden">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-600 h-4 truncate">
            {expression}
          </p>
          <div className={`font-mono-tabular font-black text-white transition-all duration-200 ${
            display.length > 12 ? "text-xl" : "text-3xl"
          }`}>
            {display}
          </div>
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-4 gap-3">
          {buttons.map((btn) => (
            <button
              key={btn.label}
              onClick={() => handleButtonClick(btn.label)}
              className={`flex h-14 items-center justify-center rounded-2xl text-sm font-bold transition-all active:scale-95 ${
                btn.span === 2 ? "col-span-2" : ""
              } ${
                btn.type === "operator" ? "bg-white/5 text-emerald-400 hover:bg-emerald-500/10" :
                btn.type === "eval" ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" :
                btn.type === "clear" ? "bg-red-500/10 text-red-400 hover:bg-red-500/20" :
                btn.type === "delete" ? "bg-white/5 text-slate-400" :
                btn.type === "done" ? "bg-emerald-500 text-black hover:bg-emerald-400" :
                "bg-white/5 text-white hover:bg-white/10"
              }`}
            >
              {btn.icon || btn.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

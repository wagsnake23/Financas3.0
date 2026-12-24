import React from 'react';
import DynamicIcon from "@/components/DynamicIcon";
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface MonthNavigatorCompactProps {
  selectedMonth: Date;
  onPreviousMonth: () => void;
  onNextMonth: () => void;
  isMobile?: boolean;
  variant: "income" | "expense" | "balance" | "yield";
  premiumMode?: boolean;
  labelFormat?: "default" | "short";
}

export const MonthNavigatorCompact: React.FC<MonthNavigatorCompactProps> = ({
  selectedMonth,
  onPreviousMonth,
  onNextMonth,
  isMobile,
  variant,
  premiumMode,
  labelFormat = "default",
}) => {

  const variantStyles = {
    balance: {
      containerVars: { "--cor-topo": "#F0F7FF", "--cor-base": "#E0EFFF" },
      border: "border-blue-300/50",
      text: "text-blue-700",
      buttonGradient: "linear-gradient(180deg, #2563EB 0%, #1E40AF 100%)",
      premiumBorder: "rgba(37, 99, 235, 0.20)",
      premiumBtnBorder: "rgba(37, 99, 235, 0.22)",
      premiumBtnText: "#1E56C5",
      premiumHoverBg: "hover:bg-blue-50/90",
    },
    expense: {
      containerVars: { "--cor-topo": "#FFF5F5", "--cor-base": "#FFEBEB" },
      border: "border-rose-300/50",
      text: "text-rose-700",
      buttonGradient: "linear-gradient(180deg, #EF4444 0%, #B91C1C 100%)",
      premiumBorder: "rgba(225, 92, 102, 0.22)",
      premiumBtnBorder: "rgba(225, 92, 102, 0.24)",
      premiumBtnText: "#C83743",
      premiumHoverBg: "hover:bg-rose-50/90",
    },
    income: {
      containerVars: { "--cor-topo": "#F0FDF4", "--cor-base": "#DCFCE7" },
      border: "border-emerald-300/50",
      text: "text-emerald-700",
      buttonGradient: "linear-gradient(180deg, #22C55E 0%, #15803D 100%)",
      premiumBorder: "rgba(26, 163, 97, 0.22)",
      premiumBtnBorder: "rgba(26, 163, 97, 0.24)",
      premiumBtnText: "#148752",
      premiumHoverBg: "hover:bg-emerald-50/90",
    },
    yield: {
      containerVars: { "--cor-topo": "#F5F3FF", "--cor-base": "#EDE9FE" },
      border: "border-purple-300/50",
      text: "text-purple-700",
      buttonGradient: "linear-gradient(180deg, #9333EA 0%, #6B21A8 100%)",
      premiumBorder: "rgba(124, 58, 237, 0.20)",
      premiumBtnBorder: "rgba(124, 58, 237, 0.22)",
      premiumBtnText: "#6D28D9",
      premiumHoverBg: "hover:bg-purple-50/90",
    }
  };

  const currentStyle = variantStyles[variant] || variantStyles.balance;

  return (
    <div
      className={cn(
        "flex items-center justify-between px-1 rounded-full transition-all h-[34px] w-[122px] border cursor-default",
        premiumMode
          ? "backdrop-blur-md antialiased"
          : cn("btn-3d shadow-none", currentStyle.border)
      )}
      style={premiumMode ? {
        background: "rgba(255, 255, 255, 0.86)",
        borderColor: currentStyle.premiumBorder,
        boxShadow: "inset 0 1.5px 3px rgba(15, 23, 42, 0.055), inset 0 -1px 0 rgba(255, 255, 255, 0.94), 0 1px 2px rgba(15, 23, 42, 0.03)",
        fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
      } : {
        ...currentStyle.containerVars,
        boxShadow: "inset 0px 1px 2px rgba(255, 255, 255, 0.4), inset 0px -1px 2px rgba(0, 0, 0, 0.05)"
      } as any}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onPreviousMonth(); }}
        className={cn(
          "rounded-full p-0 h-[22px] w-[22px] flex items-center justify-center transition-all duration-150 shrink-0 active:scale-90",
          premiumMode 
            ? cn("border hover:brightness-[0.98]", currentStyle.premiumHoverBg) 
            : "hover:opacity-90 text-white shadow-md ring-1 ring-black/10"
        )}
        style={premiumMode ? {
          background: "linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%)",
          borderColor: currentStyle.premiumBtnBorder,
          color: currentStyle.premiumBtnText,
          boxShadow: "0 1px 2px rgba(15, 23, 42, 0.06), inset 0 1px 0 rgba(255, 255, 255, 1)",
        } : {
          background: currentStyle.buttonGradient,
          boxShadow: "inset 0px 1px 1px rgba(255, 255, 255, 0.4), 0px 2px 4px rgba(0, 0, 0, 0.1)"
        }}
      >
        <DynamicIcon name="ChevronLeft" className="h-3 w-3" strokeWidth={premiumMode ? 2.6 : 4} />
      </button>

      <span
        className={cn(
          "text-[11px] px-1 flex-1 text-center whitespace-nowrap",
          labelFormat !== "short" && "uppercase",
          premiumMode
            ? "text-[#1E293B] font-semibold tracking-[-0.015em]"
            : cn("font-black tracking-tight pt-[1px]", currentStyle.text)
        )}
        style={premiumMode ? {
          fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
          fontVariantNumeric: "proportional-nums"
        } : undefined}
      >
        {labelFormat === "short"
          ? (() => {
              const m = format(selectedMonth, "MMM", { locale: ptBR }).replace(".", "");
              return `${m.charAt(0).toUpperCase()}${m.slice(1).toLowerCase()} ${format(selectedMonth, "yy")}`;
            })()
          : format(selectedMonth, "MMM / y", { locale: ptBR }).replace(".", "")}
      </span>

      <button
        onClick={(e) => { e.stopPropagation(); onNextMonth(); }}
        className={cn(
          "rounded-full p-0 h-[22px] w-[22px] flex items-center justify-center transition-all duration-150 shrink-0 active:scale-90",
          premiumMode 
            ? cn("border hover:brightness-[0.98]", currentStyle.premiumHoverBg) 
            : "hover:opacity-90 text-white shadow-md ring-1 ring-black/10"
        )}
        style={premiumMode ? {
          background: "linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%)",
          borderColor: currentStyle.premiumBtnBorder,
          color: currentStyle.premiumBtnText,
          boxShadow: "0 1px 2px rgba(15, 23, 42, 0.06), inset 0 1px 0 rgba(255, 255, 255, 1)",
        } : {
          background: currentStyle.buttonGradient,
          boxShadow: "inset 0px 1px 1px rgba(255, 255, 255, 0.4), 0px 2px 4px rgba(0, 0, 0, 0.1)"
        }}
      >
        <DynamicIcon name="ChevronRight" className="h-3 w-3" strokeWidth={premiumMode ? 2.6 : 4} />
      </button>
    </div>
  );
};

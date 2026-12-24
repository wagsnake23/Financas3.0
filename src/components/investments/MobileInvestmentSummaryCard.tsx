import React from "react";
import DynamicIcon from "@/components/DynamicIcon";
import { cn, formatCurrency } from "@/lib/utils";

interface MobileInvestmentSummaryCardProps {
  totalCurrentBalance: number;
  avgMonthlyProfitability: number;
  monthlyYieldRS: number;
  dailyYieldRS: number;
  className?: string;
}

const iconBadgeStyle: React.CSSProperties = {
  background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 52%, #1D58C8 100%)",
  border: "none",
  boxShadow:
    "0 3px 8px -1px rgba(37, 99, 235, 0.30), 0 1px 2px rgba(29, 88, 200, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.34), inset 0 -1px 0 rgba(15, 23, 42, 0.12)",
};

const renderCompactCurrency = (val: number) => {
  const formatted = formatCurrency(val);
  const match = formatted.match(/^(-?\s*R\$)\s*(.+)$/);
  if (!match) return formatted;
  return (
    <span className="inline-flex items-baseline whitespace-nowrap">
      <span className="text-[0.82em] font-semibold mr-[0.16em] opacity-85 tracking-[-0.015em]">
        {match[1]}
      </span>
      <span>{match[2]}</span>
    </span>
  );
};

export const MobileInvestmentSummaryCard: React.FC<MobileInvestmentSummaryCardProps> = ({
  totalCurrentBalance,
  avgMonthlyProfitability,
  monthlyYieldRS,
  dailyYieldRS,
  className,
}) => {
  const numericValueStyle: React.CSSProperties = {
    fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
    fontVariantNumeric: "proportional-nums",
  };

  return (
    <div
      className={cn(
        "relative overflow-hidden py-6 px-[22px] rounded-[18px] antialiased",
        className
      )}
      style={{
        background:
          "radial-gradient(circle at top right, rgba(255, 255, 255, 0.94), transparent 58%), linear-gradient(145deg, #FAFCFF 0%, #F4F8FE 52%, #EDF4FD 100%)",
        border: "1px solid rgba(37, 99, 235, 0.14)",
        backgroundClip: "padding-box",
        boxShadow:
          "0 6px 20px -4px rgba(15, 23, 42, 0.06), 0 2px 6px rgba(37, 99, 235, 0.03), inset 0 1px 0 rgba(255, 255, 255, 0.98), inset 0 -1px 0 rgba(37, 99, 235, 0.06)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
      }}
    >
      {/* Linha superior: SALDO TOTAL e MÉDIA MENSAL */}
      <div className="grid grid-cols-2 gap-x-4">
        <div className="flex flex-col">
          <div className="flex items-center gap-2 mb-2">
            <div
              className="p-2 rounded-xl flex items-center justify-center shrink-0"
              style={iconBadgeStyle}
            >
              <DynamicIcon name="DollarSign" className="h-3.5 w-3.5 text-white" strokeWidth={2.7} />
            </div>
            <h4 className="text-[10.5px] font-semibold text-[#1E56C5] tracking-[0.06em] leading-none">
              SALDO TOTAL
            </h4>
          </div>
          <p
            className="text-[18px] font-bold text-[#1E293B] tracking-[-0.025em] leading-none"
            style={numericValueStyle}
          >
            {renderCompactCurrency(totalCurrentBalance)}
          </p>
        </div>

        <div className="flex flex-col items-end text-right">
          <div className="flex flex-row-reverse items-center gap-2 mb-2">
            <div
              className="p-2 rounded-xl flex items-center justify-center shrink-0"
              style={iconBadgeStyle}
            >
              <DynamicIcon name="Percent" className="h-3.5 w-3.5 text-white" strokeWidth={2.7} />
            </div>
            <h4 className="text-[10.5px] font-semibold text-[#1E56C5] tracking-[0.06em] leading-none">
              MÉDIA MENSAL
            </h4>
          </div>
          <div className="flex items-baseline gap-0.5" style={numericValueStyle}>
            <p className="text-[18px] font-bold text-[#1E293B] tracking-[-0.025em] leading-none">
              {(avgMonthlyProfitability ?? 0).toFixed(2).replace(".", ",")}%
            </p>
            <span className="text-[9px] font-semibold text-[#64748B] uppercase tracking-[0.02em] ml-0.5">
              A.M.
            </span>
          </div>
        </div>
      </div>

      {/* Separador horizontal delicado */}
      <div
        aria-hidden="true"
        className="w-full h-[1px] my-3.5"
        style={{
          background:
            "linear-gradient(90deg, rgba(203, 221, 243, 0.25) 0%, rgba(203, 221, 243, 0.85) 50%, rgba(203, 221, 243, 0.25) 100%)",
        }}
      />

      {/* Linha inferior: MENSAL e DIÁRIO */}
      <div className="grid grid-cols-2 gap-x-4">
        <div className="flex flex-col">
          <div className="flex items-center gap-2 mb-2">
            <div
              className="p-2 rounded-xl flex items-center justify-center shrink-0"
              style={iconBadgeStyle}
            >
              <DynamicIcon name="Calendar" className="h-3.5 w-3.5 text-white" strokeWidth={2.7} />
            </div>
            <h4 className="text-[10.5px] font-semibold text-[#1E56C5] tracking-[0.06em] leading-none">
              MENSAL
            </h4>
          </div>
          <p
            className="text-[18px] font-bold text-[#1E293B] tracking-[-0.025em] leading-none"
            style={numericValueStyle}
          >
            {renderCompactCurrency(monthlyYieldRS)}
          </p>
        </div>

        <div className="flex flex-col items-end text-right">
          <div className="flex flex-row-reverse items-center gap-2 mb-2">
            <div
              className="p-2 rounded-xl flex items-center justify-center shrink-0"
              style={iconBadgeStyle}
            >
              <DynamicIcon name="Clock" className="h-3.5 w-3.5 text-white" strokeWidth={2.7} />
            </div>
            <h4 className="text-[10.5px] font-semibold text-[#1E56C5] tracking-[0.06em] leading-none">
              DIÁRIO
            </h4>
          </div>
          <p
            className="text-[18px] font-bold text-[#1E293B] tracking-[-0.025em] leading-none"
            style={numericValueStyle}
          >
            {renderCompactCurrency(dailyYieldRS)}
          </p>
        </div>
      </div>
    </div>
  );
};

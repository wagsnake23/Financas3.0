import { Card } from "@/components/ui/card";
import DynamicIcon from "./DynamicIcon";
import { cn, formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button"; // Import Button

// NEW IMPORT
import { MonthNavigatorCompact } from "./MonthNavigatorCompact"; // Updated import

interface StatCardProps {
  // Renamed existing props for clarity and flexibility
  mainStatTitle: string;
  mainStatValue: number;

  // New props for an optional secondary stat block (like "Pago este mês")
  secondaryStatTitle?: string;
  secondaryStatValue?: number;

  // Existing props, adjusted
  icon?: string; // Make icon optional, as it might be hidden
  variant: "income" | "expense" | "balance" | "yield";
  trend?: string; // Percentual de tendência (ex: "+12%" ou "-8%")
  trendIsPositive?: boolean; // NEW: Se a tendência é positiva (melhorar) ou negativa (piorar)

  // Content for the top-right corner (e.g., MonthBadge or MonthNavigatorCompact)
  topRightContent?: React.ReactNode;

  // Option to hide the main icon (e.g., when topRightContent is present and icon is not desired)
  hideMainIcon?: boolean;

  children?: React.ReactNode; // For buttons
  chartContent?: React.ReactNode; // For charts
  isMobile?: boolean;
  childrenAlignment?: "start" | "end" | "center";
  // Removed onNextMonth prop as it will be handled by MonthNavigatorCompact
  annualTotalValue?: number; // NEW: Prop for the annual total value
  annualTotalLabel?: string; // NEW: Prop for the annual total label (e.g., "Total Anual")
  neumorphism?: boolean; // NEW PROP for Neumorphism style
  id?: string; // NEW: Prop for accessibility and scrolling
  isPercentage?: boolean; // NEW: Prop to display value as percentage
  className?: string; // NEW: Custom class name
  forceTransparentBackground?: boolean; // NEW: Force transparent background
  secondaryStatContent?: React.ReactNode; // NEW: Custom content for secondary stat
  bottomRightContent?: React.ReactNode; // NEW: Content for bottom-right corner matching bottom-left alignment
  glass?: boolean; // NEW: Glassmorphism style
  dashboardPremiumStyle?: boolean; // NEW: Apply premium dashboard modern styles
}

export const StatCard = ({
  mainStatTitle,
  mainStatValue,
  secondaryStatTitle,
  secondaryStatValue,
  icon, // Now optional
  variant,
  trend,
  topRightContent,
  hideMainIcon = false, // Default to false
  children,
  chartContent,
  isMobile,
  childrenAlignment = "end",
  annualTotalValue,
  annualTotalLabel,
  trendIsPositive, // NEW
  neumorphism = false, // Default to false
  id, // Destructure new prop
  isPercentage = false,
  className,

  forceTransparentBackground = false,
  secondaryStatContent, // Destructure new prop
  bottomRightContent, // Destructure new prop
  glass = false, // Destructure new prop
  dashboardPremiumStyle = false, // Destructure new prop
}: StatCardProps) => {
  const premiumStyles = {
    income: {
      background: dashboardPremiumStyle ? "radial-gradient(circle at top right, rgba(255,255,255,0.88), transparent 58%), linear-gradient(145deg, #F5FDF8 0%, #EEFBF3 48%, #E4F7EC 100%)" : "linear-gradient(135deg, rgba(34, 197, 94, 0.09) 0%, #FFFFFF 20%, #FFFFFF 80%, rgba(34, 197, 94, 0.09) 100%)",
      border: dashboardPremiumStyle ? "1px solid rgba(26, 163, 97, 0.20)" : "none",
      outline: dashboardPremiumStyle ? "none" : "1px solid rgba(34, 197, 94, 0.05)",
      shadow: dashboardPremiumStyle ? "0 2px 10px -2px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 rgba(26, 163, 97, 0.08)" : "inset 0 1px 0 rgba(255,255,255,1), inset 0 -4px 12px rgba(0,0,0,0.01), inset 0 0 14px rgba(34, 197, 94, 0.09)",
      titleColor: dashboardPremiumStyle ? "#148752" : "#16a34a",
      iconFilter: "drop-shadow(0 1px 0 rgba(255, 255, 255, 0.85)) drop-shadow(0 2px 3px rgba(20, 135, 82, 0.22))"
    },
    expense: {
      background: dashboardPremiumStyle ? "radial-gradient(circle at top right, rgba(255,255,255,0.88), transparent 58%), linear-gradient(145deg, #FFF7F8 0%, #FFF1F2 48%, #FFE9EC 100%)" : "linear-gradient(135deg, rgba(239, 68, 68, 0.09) 0%, #FFFFFF 20%, #FFFFFF 80%, rgba(239, 68, 68, 0.09) 100%)",
      border: dashboardPremiumStyle ? "1px solid rgba(225, 92, 102, 0.20)" : "none",
      outline: dashboardPremiumStyle ? "none" : "1px solid rgba(239, 68, 68, 0.05)",
      shadow: dashboardPremiumStyle ? "0 2px 10px -2px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 rgba(225, 92, 102, 0.08)" : "inset 0 1px 0 rgba(255,255,255,1), inset 0 -4px 12px rgba(0,0,0,0.01), inset 0 0 14px rgba(239, 68, 68, 0.09)",
      titleColor: dashboardPremiumStyle ? "#C83743" : "#dc2626",
      iconFilter: "drop-shadow(0 1px 0 rgba(255, 255, 255, 0.85)) drop-shadow(0 2px 3px rgba(200, 55, 67, 0.22))"
    },
    balance: {
      background: dashboardPremiumStyle ? "radial-gradient(circle at top right, rgba(255,255,255,0.88), transparent 58%), linear-gradient(145deg, #F5F9FF 0%, #EDF4FF 48%, #E4EEFE 100%)" : "linear-gradient(135deg, rgba(59, 130, 246, 0.09) 0%, #FFFFFF 20%, #FFFFFF 80%, rgba(59, 130, 246, 0.09) 100%)",
      border: dashboardPremiumStyle ? "1px solid rgba(37, 99, 235, 0.18)" : "none",
      outline: dashboardPremiumStyle ? "none" : "1px solid rgba(59, 130, 246, 0.05)",
      shadow: dashboardPremiumStyle ? "0 2px 10px -2px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 rgba(37, 99, 235, 0.08)" : "inset 0 1px 0 rgba(255,255,255,1), inset 0 -4px 12px rgba(0,0,0,0.01), inset 0 0 14px rgba(59, 130, 246, 0.09)",
      titleColor: dashboardPremiumStyle ? "#1E56C5" : "#2563eb",
      iconFilter: "drop-shadow(0 1px 0 rgba(255, 255, 255, 0.85)) drop-shadow(0 2px 3px rgba(30, 86, 197, 0.22))"
    },
    yield: {
      background: dashboardPremiumStyle ? "radial-gradient(circle at top right, rgba(255,255,255,0.88), transparent 58%), linear-gradient(145deg, #FAF7FF 0%, #F4EEFF 48%, #EDE5FE 100%)" : "linear-gradient(135deg, rgba(147, 51, 234, 0.09) 0%, #FFFFFF 20%, #FFFFFF 80%, rgba(147, 51, 234, 0.09) 100%)",
      border: dashboardPremiumStyle ? "1px solid rgba(124, 58, 237, 0.18)" : "none",
      outline: dashboardPremiumStyle ? "none" : "1px solid rgba(147, 51, 234, 0.05)",
      shadow: dashboardPremiumStyle ? "0 2px 10px -2px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 rgba(124, 58, 237, 0.08)" : "inset 0 1px 0 rgba(255,255,255,1), inset 0 -4px 12px rgba(0,0,0,0.01), inset 0 0 14px rgba(147, 51, 234, 0.09)",
      titleColor: dashboardPremiumStyle ? "#6D28D9" : "hsl(var(--yield-darker))",
      iconFilter: "drop-shadow(0 1px 0 rgba(255, 255, 255, 0.85)) drop-shadow(0 2px 3px rgba(109, 40, 217, 0.22))",
      badgeBg: "bg-purple-600",
      badgeShadow: "shadow-[0_0_12px_rgba(147,51,234,0.4)]"
    }
  };

  const renderPremiumCurrency = (val: number) => {
    const formatted = formatCurrency(val);
    const match = formatted.match(/^(-?\s*R\$)\s*(.+)$/);
    if (!match) return formatted;
    return (
      <span className="inline-flex items-baseline whitespace-nowrap">
        <span className="text-[0.85em] font-semibold mr-[0.18em] tracking-[-0.02em]">
          {match[1]}
        </span>
        <span>{match[2]}</span>
      </span>
    );
  };

  const headerBadgeStyles = {
    income: "bg-green-100/50 text-green-600 border border-green-200",
    expense: "bg-red-100/50 text-red-600 border border-red-200",
    balance: "bg-blue-100/50 text-blue-600 border border-blue-200",
    yield: "bg-purple-100/50 text-purple-600 border border-purple-200",
  };

  const labelStyles = {
    income: "text-[hsl(var(--success-darker))]",
    expense: "text-[hsl(var(--destructive-darker))]",
    balance: "text-[hsl(var(--primary-darker))]",
    yield: "text-[hsl(var(--yield-darker))]",
  };

  const iconStyles = {
    income: "bg-green-100/80 text-green-600",
    expense: "bg-red-100/80 text-red-600",
    balance: "bg-blue-100/80 text-blue-600",
    yield: "bg-purple-100/80 text-purple-600",
  };

  const currentStyle = premiumStyles[variant];

  return (
    <Card
      id={id}
      style={{
        background: currentStyle.background,
        backgroundBlendMode: "soft-light",
        backdropFilter: dashboardPremiumStyle ? "blur(12px)" : "blur(6px)",
        WebkitBackdropFilter: dashboardPremiumStyle ? "blur(12px)" : undefined,
        backgroundClip: dashboardPremiumStyle ? "padding-box" : undefined,
        border: dashboardPremiumStyle ? currentStyle.border : "1px solid rgba(0,0,0,0.06)",
        outline: currentStyle.outline,
        boxShadow: currentStyle.shadow,
        fontFamily: dashboardPremiumStyle ? "'Plus Jakarta Sans', 'Inter', sans-serif" : undefined,
      }}
      className={cn(
        "transition-all duration-300 animate-fade-in flex flex-col relative overflow-hidden",
        dashboardPremiumStyle ? "rounded-[24px] antialiased" : "",
        isMobile ? "p-4 min-h-[140px]" : "p-7 h-full min-h-[200px] rounded-3xl",
        className
      )}
    >
      {/* Formas orgânicas temáticas de fundo */}
      {dashboardPremiumStyle && (
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden rounded-[24px]" style={{ zIndex: 0 }}>
          <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox={isMobile ? "0 0 400 180" : "0 0 500 220"}>
            <defs>
              <linearGradient id={`wave-grad-${variant}-${isMobile ? "mob" : "desk"}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity={isMobile ? "0.15" : "0.12"} />
              </linearGradient>
            </defs>
            <path d={isMobile ? "M 60,0 C 150,55 240,65 380,15 L 400,0 Z" : "M 80,0 C 180,60 300,75 480,20 L 500,0 Z"} fill="rgba(255,255,255,0.5)" />
            <path d={isMobile ? "M 0,180 Q 120,115 220,135 T 400,85 L 400,180 Z" : "M 0,220 Q 150,135 280,165 T 500,105 L 500,220 Z"} fill={`url(#wave-grad-${variant}-${isMobile ? "mob" : "desk"})`} />
          </svg>
        </div>
      )}

      <div className={cn("flex flex-col h-full w-full justify-between relative", dashboardPremiumStyle ? "z-20" : "")}>
      {/* Top Section: Trend, Title/Value and Month Navigator */}
      <div className="flex justify-between items-start mb-1 -mt-[2px] w-full">
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-0">
            <div className={cn("flex items-center -translate-y-[2px]", dashboardPremiumStyle ? "gap-1.5 mb-[1px]" : "gap-1.5")}>
              {icon && !hideMainIcon && (
                <DynamicIcon 
                  name={icon} 
                  className={cn(
                    "shrink-0",
                    dashboardPremiumStyle
                      ? (isMobile ? "w-[17px] h-[17px]" : "w-[19px] h-[19px]")
                      : (isMobile ? "w-[16px] h-[16px]" : "w-[18px] h-[18px]")
                  )} 
                  style={{
                    color: currentStyle.titleColor,
                    filter: dashboardPremiumStyle ? currentStyle.iconFilter : undefined,
                  }} 
                  strokeWidth={dashboardPremiumStyle ? 2.35 : 2.5}
                />
              )}
              <h2 
                className={cn(
                  "font-semibold",
                  dashboardPremiumStyle
                    ? (isMobile ? "text-[15px] tracking-[-0.015em]" : "text-[16.5px] tracking-[-0.015em]")
                    : (isMobile ? "text-[15px] tracking-wide" : "text-[17px] tracking-wide")
                )} 
                style={{ 
                  color: currentStyle.titleColor, 
                  textShadow: "none"
                }}
              >
                {mainStatTitle}
              </h2>
            </div>
            <p 
              className={cn(
                "leading-none",
                dashboardPremiumStyle
                  ? cn("font-bold text-[#1E293B] tracking-[-0.03em] mt-0", isMobile ? "text-[19px]" : "text-[23px]")
                  : cn("font-extrabold text-slate-800 font-roboto tracking-tight -mt-1.5", isMobile ? "text-[18px]" : "text-[22px]")
              )}
              style={dashboardPremiumStyle ? {
                fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
                fontVariantNumeric: "proportional-nums"
              } : undefined}
            >
              {isPercentage
                ? `${mainStatValue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
                : (dashboardPremiumStyle ? renderPremiumCurrency(mainStatValue) : formatCurrency(mainStatValue))}
            </p>
          </div>
        </div>

        {topRightContent && (
          <div className="flex items-center mt-0 ml-2">
            {topRightContent}
          </div>
        )}
      </div>

      {/* Middle Section: Trend Info (Legacy text position remains for other info if needed, but trend goes to badge) */}
      <div className="flex flex-col gap-1 mt-1">
        {trend && !trend.includes('%') && (
          <p className={cn("text-[9px] md:text-[10px] font-bold opacity-80 mb-2", labelStyles[variant])}>
            {trend}
          </p>
        )}
      </div>

      {/* Chart Content (100% Width) */}
      {chartContent && (
        <div className={cn(
          "w-full flex items-end pointer-events-none mt-6 relative",
          isMobile ? "h-[75px]" : "h-[100px]" // Increased by ~50% from 50/70
        )}>
          {chartContent}
        </div>
      )}

      {/* Bottom Section: Metrics Aligned at the Bottom */}
      <div className="mt-0.5 flex justify-between items-end min-h-[40px]">
        {/* Left Side: Secondary Stats & Children (Horizontal alignment for metrics) */}
        <div className="flex items-end gap-4">
          {secondaryStatValue !== undefined && (
            <div className="flex flex-col items-start gap-0.5 md:gap-1">
              <p 
                className={cn(
                  "font-medium leading-none",
                  dashboardPremiumStyle ? "opacity-85 tracking-[-0.01em]" : "font-roboto opacity-90",
                  isMobile ? "text-[12.5px]" : "text-[13.5px]"
                )}
                style={{ color: currentStyle.titleColor }}
              >
                {secondaryStatTitle}
              </p>
              <p
                className={cn(
                  "leading-none",
                  dashboardPremiumStyle
                    ? cn("font-bold text-[#1E293B] tracking-[-0.025em]", isMobile ? "text-[15px]" : "text-[16.5px]")
                    : cn("font-extrabold text-slate-800 font-roboto tracking-tight", isMobile ? "text-[15px]" : "text-[16px]")
                )}
                style={dashboardPremiumStyle ? {
                  fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
                  fontVariantNumeric: "proportional-nums"
                } : undefined}
              >
                {dashboardPremiumStyle ? renderPremiumCurrency(secondaryStatValue) : formatCurrency(secondaryStatValue)}
              </p>
            </div>
          )}

          {/* Tendência integrada ao Bottom */}
          {trend && trend.includes('%') && (
            <div className={cn(
              "flex items-center justify-center px-2 py-[3px] rounded-full text-[10.5px] leading-none gap-1 mb-[2px] tabular-nums",
              dashboardPremiumStyle 
                ? cn(
                    "font-semibold border",
                    (variant === 'expense' ? !trendIsPositive : trendIsPositive)
                      ? "bg-[#E6F7EE]/90 text-[#148752] border-[#BCE8D0]"
                      : "bg-[#FEECEC]/90 text-[#C83743] border-[#F6C8CD]"
                  )
                : cn("font-bold shadow-sm", headerBadgeStyles[variant])
            )}>
              <DynamicIcon 
                name={trendIsPositive ? "TrendingUp" : "TrendingDown"} 
                className="h-3 w-3" 
                strokeWidth={2.5} 
              />
              <span>{trend.split(' ')[0].replace(/[+-]/g, '')}</span>
            </div>
          )}

          {children && (
            <div className={cn(
              "flex items-center gap-2",
              childrenAlignment === "start" ? "justify-start" : "justify-end"
            )}>
              {children}
            </div>
          )}
        </div>

        {/* Right Side: Annual Totals (Aligned at bottom) */}
        <div className="flex items-end">
          {annualTotalValue !== undefined && (
            <div className={cn(
              "flex flex-col items-end gap-0.5 md:gap-1",
              dashboardPremiumStyle ? "items-end translate-y-[1px]" : "items-end"
            )}>
              {dashboardPremiumStyle ? (
                <div className="flex items-center gap-1.5" style={{ color: currentStyle.titleColor }}>
                  <DynamicIcon name="Wallet" className="hidden md:block h-3.5 w-3.5 opacity-75" strokeWidth={2.2} />
                  <p className={cn("font-medium leading-none opacity-85 tracking-[-0.01em]", isMobile ? "text-[12.5px]" : "text-[13.5px]")}>{annualTotalLabel || "Total anual"}</p>
                </div>
              ) : (
                <p 
                  className={cn("font-medium leading-none font-roboto opacity-90", isMobile ? "text-[13px]" : "text-[14px]")}
                  style={{ color: currentStyle.titleColor }}
                >
                  {annualTotalLabel || "Total anual"}
                </p>
              )}
              <p
                className={cn(
                  "leading-none",
                  dashboardPremiumStyle
                    ? cn("font-bold text-[#1E293B] tracking-[-0.025em]", isMobile ? "text-[15px]" : "text-[16.5px]")
                    : cn("font-extrabold text-slate-800 font-roboto tracking-tight", isMobile ? "mt-0 text-[15px]" : "mt-0.5 text-[16px]")
                )}
                style={dashboardPremiumStyle ? {
                  fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
                  fontVariantNumeric: "proportional-nums"
                } : undefined}
              >
                {dashboardPremiumStyle ? renderPremiumCurrency(annualTotalValue) : formatCurrency(annualTotalValue)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Legacy Port Case */}
      {bottomRightContent && !chartContent && (
        <div className={cn("absolute bottom-4 right-8", dashboardPremiumStyle ? "z-20" : "")}>
          {bottomRightContent}
        </div>
      )}
      </div>
    </Card>
  );
};

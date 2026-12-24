import React, { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Cell } from "recharts"; // Removido Tooltip
import { Tables } from "@/integrations/supabase/types";
import { format, subMonths, getMonth, getYear } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn, formatCurrency } from "@/lib/utils";

interface MonthlyRevenueBarChartProps {
  revenues: Tables<'receitas'>[];
  currentDate: Date;
  isMobile?: boolean;
  onMonthClick: (date: Date) => void;
  getMonthlyRevenuesFn?: (monthStr: string) => number;
}

export const MonthlyRevenueBarChart: React.FC<MonthlyRevenueBarChartProps> = ({
  revenues,
  currentDate,
  isMobile,
  onMonthClick,
  getMonthlyRevenuesFn,
}) => {
  const chartData = useMemo(() => {
    const dataMap: { [key: string]: { month: string; revenues: number; fullDate: Date; isCurrentMonth: boolean } } = {};
    const currentYear = getYear(currentDate);
    const currentMonthIndex = getMonth(currentDate);

    for (let i = 0; i < 12; i++) {
      const monthDate = subMonths(new Date(currentYear, 11), 11 - i);
      const monthKey = format(monthDate, "MMM", { locale: ptBR });
      const isCurrentMonth = getMonth(monthDate) === currentMonthIndex && getYear(monthDate) === currentYear;
      dataMap[monthKey] = { month: monthKey, revenues: 0, fullDate: monthDate, isCurrentMonth };
    }

    if (getMonthlyRevenuesFn) {
      Object.values(dataMap).forEach(entry => {
        const monthStr = format(entry.fullDate, "yyyy-MM");
        entry.revenues = getMonthlyRevenuesFn(monthStr);
      });
    } else {
      if (process.env.NODE_ENV === 'development') {
        console.error('[MonthlyRevenueBarChart] Missing required prop: getMonthlyRevenuesFn');
      }
    }

    return Object.values(dataMap).sort((a, b) => a.fullDate.getTime() - b.fullDate.getTime());
  }, [revenues, currentDate, getMonthlyRevenuesFn]);

  if (chartData.every(d => d.revenues === 0)) {
    return (
      <div className={cn("h-24 flex items-center justify-center text-muted-foreground text-sm", isMobile && "h-16 text-xs")}>
        Nenhuma receita registrada este ano.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%" minHeight={isMobile ? 120 : 140}>
      <BarChart data={chartData} margin={{ top: 25, right: 0, left: 0, bottom: 0 }} barCategoryGap="15%">
        <CartesianGrid vertical={false} stroke="#cbd5e1" strokeDasharray="3 3" opacity={0.42} />
        <XAxis
          dataKey="month"
          height={24}
          axisLine={false}
          tickLine={false}
          interval={0}
          tick={({ x, y, payload }) => {
            const entry = chartData[payload.index];
            const isCurrentMonth = entry.isCurrentMonth;
            const color = isCurrentMonth ? "#148752" : "#64748B";
            
            return (
              <g>
                <text
                  x={x}
                  y={y}
                  dy={10}
                  textAnchor="middle"
                  fill={color}
                  style={{ 
                    fontSize: isMobile ? "10px" : "11px", 
                    fontWeight: isCurrentMonth ? 700 : 500, 
                    cursor: "pointer", 
                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif"
                  }}
                  onClick={() => onMonthClick(entry.fullDate)}
                >
                  {payload.value.charAt(0).toUpperCase() + payload.value.substring(1, 3).toLowerCase()}
                </text>
                {isCurrentMonth && (
                  <circle cx={x} cy={y + 18} r={2.5} fill="#16A34A" />
                )}
              </g>
            );
          }}
        />
        <YAxis hide={true} domain={[0, 'dataMax']} />
        
        <Bar 
          dataKey="revenues" 
          barSize={isMobile ? 18 : 24} 
          activeBar={false}
          shape={(props: any) => {
            const { x, y, width, height, payload } = props;
            if (height === 0 || Number.isNaN(height)) return null;

            const isCurrentMonth = payload.isCurrentMonth;
            const newHeight = height;
            const newY = y;
            
            const r = Math.min(5, newHeight / 2);
            const path = `M${x},${newY + r} A${r},${r} 0 0,1 ${x + r},${newY} L${x + width - r},${newY} A${r},${r} 0 0,1 ${x + width},${newY + r} L${x + width},${newY + newHeight - r} A${r},${r} 0 0,1 ${x + width - r},${newY + newHeight} L${x + r},${newY + newHeight} A${r},${r} 0 0,1 ${x},${newY + newHeight - r} Z`;

            const gradientId = `barGrad-rev-prem-${isCurrentMonth ? 'act' : 'inact'}`;
            const sheenGradId = `barSheen-rev-prem-${isCurrentMonth ? 'act' : 'inact'}`;
            const strokeGradId = `strokeGrad-rev-prem-${isCurrentMonth ? 'act' : 'inact'}`;

            return (
              <g>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    {isCurrentMonth ? (
                      <>
                        <stop offset="0%" stopColor="#33C680" stopOpacity={0.98} />
                        <stop offset="50%" stopColor="#19A361" stopOpacity={0.98} />
                        <stop offset="100%" stopColor="#12804C" stopOpacity={1} />
                      </>
                    ) : (
                      <>
                        <stop offset="0%" stopColor="#8AE0B5" stopOpacity={0.72} />
                        <stop offset="52%" stopColor="#5CC993" stopOpacity={0.68} />
                        <stop offset="100%" stopColor="#3DB67B" stopOpacity={0.65} />
                      </>
                    )}
                  </linearGradient>
                  <linearGradient id={sheenGradId} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isCurrentMonth ? 0.22 : 0.18} />
                    <stop offset="38%" stopColor="#FFFFFF" stopOpacity={0.04} />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id={strokeGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isCurrentMonth ? 0.72 : 0.62} />
                    <stop offset="45%" stopColor="#FFFFFF" stopOpacity={0.18} />
                    <stop offset="100%" stopColor={isCurrentMonth ? "#1FA968" : "#6EE7B7"} stopOpacity={0.18} />
                  </linearGradient>
                </defs>
                <path d={path} fill={`url(#${gradientId})`} />
                <path d={path} fill={`url(#${sheenGradId})`} stroke={`url(#${strokeGradId})`} strokeWidth="1" />
              </g>
            );
          }}
        />
      </BarChart>
    </ResponsiveContainer>
  );
};

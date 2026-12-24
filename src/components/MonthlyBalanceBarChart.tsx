import React, { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Cell } from "recharts";
import { Tables } from "@/integrations/supabase/types";
import { format, getMonth, getYear } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface MonthlyBalanceBarChartProps {
    revenues: Tables<'receitas'>[];
    expenseInstallments: (Tables<'despesas_parcelas'> & { despesas: Pick<Tables<'despesas'>, 'categoria_id'> | null })[];
    currentDate: Date;
    isMobile?: boolean;
    onMonthClick: (date: Date) => void;
    getMonthlyExpensesFn?: (monthStr: string) => number;
    getMonthlyRevenuesFn?: (monthStr: string) => number;
    isMonthProjectedFn?: (monthStr: string) => boolean;
    disablePattern?: boolean;
}

export const MonthlyBalanceBarChart: React.FC<MonthlyBalanceBarChartProps> = ({
    revenues,
    expenseInstallments,
    currentDate,
    isMobile,
    onMonthClick,
    getMonthlyExpensesFn,
    getMonthlyRevenuesFn,
    isMonthProjectedFn,
    disablePattern,
}) => {
    const chartData = useMemo(() => {
        const dataMap: { [key: string]: { month: string; balance: number; fullDate: Date; isCurrentMonth: boolean; isProjected: boolean } } = {};
        const currentYear = getYear(currentDate);
        const currentMonthIndex = getMonth(currentDate);

        // Initialize data for the 12 months of the current year
        for (let i = 0; i < 12; i++) {
            const monthDate = new Date(currentYear, i, 1);
            const monthKey = format(monthDate, "MMM", { locale: ptBR });
            const monthStr = format(monthDate, "yyyy-MM");
            const isCurrentMonth = getMonth(monthDate) === currentMonthIndex && getYear(monthDate) === currentYear;
            const isProjected = isMonthProjectedFn ? isMonthProjectedFn(monthStr) : false;
            dataMap[monthKey] = { month: monthKey, balance: 0, fullDate: monthDate, isCurrentMonth, isProjected };
        }

        if (getMonthlyExpensesFn && getMonthlyRevenuesFn) {
            Object.values(dataMap).forEach(entry => {
                const monthStr = format(entry.fullDate, "yyyy-MM");
                entry.balance = getMonthlyRevenuesFn(monthStr) - getMonthlyExpensesFn(monthStr);
            });
        } else {
            // Fallback to legacy calculation
            // Add revenues
            revenues.forEach(revenue => {
                const data = revenue.data;
                if (data === "1900-01-01") return;
                const revenueYear = Number(data.substring(0, 4));
                const revenueMonthIndex = Number(data.substring(5, 7)) - 1;

                if (revenueYear === currentYear) {
                    const monthDate = new Date(currentYear, revenueMonthIndex, 1);
                    const monthKey = format(monthDate, "MMM", { locale: ptBR });
                    if (dataMap[monthKey]) {
                        dataMap[monthKey].balance += revenue.valor;
                    }
                }
            });

            // Subtract expenses
            expenseInstallments.forEach(installment => {
                const vencimento = installment.vencimento;
                const installmentYear = Number(vencimento.substring(0, 4));
                const installmentMonthIndex = Number(vencimento.substring(5, 7)) - 1;

                if (installmentYear === currentYear) {
                    const monthDate = new Date(currentYear, installmentMonthIndex, 1);
                    const monthKey = format(monthDate, "MMM", { locale: ptBR });
                    if (dataMap[monthKey]) {
                        dataMap[monthKey].balance -= installment.valor_parcela;
                    }
                }
            });
        }

        return Object.values(dataMap)
            .sort((a, b) => a.fullDate.getTime() - b.fullDate.getTime())
            .map(d => ({ ...d, absBalance: Math.abs(d.balance) }));
    }, [revenues, expenseInstallments, currentDate, getMonthlyExpensesFn, getMonthlyRevenuesFn, isMonthProjectedFn]);

    const allZero = chartData.every(d => d.balance === 0);

    if (allZero) {
        return (
            <div className={cn("h-24 flex items-center justify-center text-muted-foreground text-sm", isMobile && "h-16 text-xs")}>
                Nenhum dado para o período.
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
                    const isPositive = entry.balance >= 0;
                    const isCurrentMonth = entry.isCurrentMonth;
                    const color = isCurrentMonth
                        ? (isPositive ? "#1E56C5" : "#C83743")
                        : "#64748B";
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
                                <circle cx={x} cy={y + 18} r={2.5} fill={isPositive ? "#2563EB" : "#DC2626"} />
                            )}
                        </g>
                    );
                }}
            />
            <YAxis hide={true} domain={[0, 'dataMax']} />
            
            <Bar 
                dataKey="absBalance" 
                barSize={isMobile ? 18 : 24} 
                activeBar={false}
                shape={(props: any) => {
                    const { x, y, width, height, payload } = props;
                    if (Number.isNaN(height)) return null;

                    const newHeight = height === 0 ? 4 : height;
                    const newY = height === 0 ? y - 4 : y;

                    const isCurrentMonth = payload.isCurrentMonth;
                    const isPositive = payload.balance >= 0;
                    
                    const r = Math.min(5, newHeight / 2);
                    const path = `M${x},${newY + r} A${r},${r} 0 0,1 ${x + r},${newY} L${x + width - r},${newY} A${r},${r} 0 0,1 ${x + width},${newY + r} L${x + width},${newY + newHeight - r} A${r},${r} 0 0,1 ${x + width - r},${newY + newHeight} L${x + r},${newY + newHeight} A${r},${r} 0 0,1 ${x},${newY + newHeight - r} Z`;

                    const useProjected = disablePattern ? false : payload.isProjected;

                    const gradientId = `barGrad-bal-prem-${isPositive ? 'pos' : 'neg'}-${isCurrentMonth ? 'act' : 'inact'}`;
                    const sheenGradId = `barSheen-bal-prem-${isPositive ? 'pos' : 'neg'}-${isCurrentMonth ? 'act' : 'inact'}`;
                    const strokeGradId = `strokeGrad-bal-prem-${isPositive ? 'pos' : 'neg'}-${isCurrentMonth ? 'act' : 'inact'}`;
                    const patternId = `pattern-projected-bal-prem-${isPositive ? 'pos' : 'neg'}`;
                    const patternColor = isPositive ? "#5A9AF8" : "#F46B74";

                    return (
                        <g>
                            <defs>
                                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                    {isCurrentMonth ? (
                                        isPositive ? (
                                            <>
                                                <stop offset="0%" stopColor="#5596F8" stopOpacity={0.98} />
                                                <stop offset="50%" stopColor="#2C72E6" stopOpacity={0.98} />
                                                <stop offset="100%" stopColor="#1B54BE" stopOpacity={1} />
                                            </>
                                        ) : (
                                            <>
                                                <stop offset="0%" stopColor="#F2636D" stopOpacity={0.98} />
                                                <stop offset="50%" stopColor="#DF3F4C" stopOpacity={0.98} />
                                                <stop offset="100%" stopColor="#C22936" stopOpacity={1} />
                                            </>
                                        )
                                    ) : (
                                        isPositive ? (
                                            <>
                                                <stop offset="0%" stopColor="#9CC2FC" stopOpacity={useProjected ? 0.50 : 0.72} />
                                                <stop offset="52%" stopColor="#73A5F8" stopOpacity={useProjected ? 0.44 : 0.68} />
                                                <stop offset="100%" stopColor="#538DF0" stopOpacity={useProjected ? 0.38 : 0.65} />
                                            </>
                                        ) : (
                                            <>
                                                <stop offset="0%" stopColor="#F8A6AD" stopOpacity={useProjected ? 0.50 : 0.72} />
                                                <stop offset="52%" stopColor="#F07F89" stopOpacity={useProjected ? 0.44 : 0.68} />
                                                <stop offset="100%" stopColor="#E5626E" stopOpacity={useProjected ? 0.38 : 0.65} />
                                            </>
                                        )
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
                                    <stop offset="100%" stopColor={isPositive ? (isCurrentMonth ? "#3076E8" : "#93C5FD") : (isCurrentMonth ? "#E04854" : "#F8A6AD")} stopOpacity={0.18} />
                                </linearGradient>
                                <pattern id={patternId} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                                    <rect width="2" height="4" fill={patternColor} fillOpacity="0.55" />
                                    <rect x="2" width="2" height="4" fill="transparent" />
                                </pattern>
                            </defs>
                            {useProjected ? (
                                <path d={path} fill={`url(#${patternId})`} stroke={`url(#${strokeGradId})`} strokeWidth="1" strokeDasharray="2 2" />
                            ) : (
                                <>
                                    <path d={path} fill={`url(#${gradientId})`} />
                                    <path d={path} fill={`url(#${sheenGradId})`} stroke={`url(#${strokeGradId})`} strokeWidth="1" />
                                </>
                            )}
                        </g>
                    );
                }}
            />
        </BarChart>
    </ResponsiveContainer>
    );
};

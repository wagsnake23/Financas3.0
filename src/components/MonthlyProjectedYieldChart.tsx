import React, { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Cell } from "recharts";
import { Tables } from "@/integrations/supabase/types";
import { format, getMonth, getYear } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface MonthlyProjectedYieldChartProps {
    revenues: Tables<'receitas'>[];
    expenseInstallments: (Tables<'despesas_parcelas'> & { despesas: Pick<Tables<'despesas'>, 'categoria_id'> | null })[];
    currentDate: Date;
    projectedMonthlyYield: number;
    isMobile?: boolean;
    onMonthClick: (date: Date) => void;
}

export const MonthlyProjectedYieldChart: React.FC<MonthlyProjectedYieldChartProps> = ({
    revenues,
    expenseInstallments,
    currentDate,
    projectedMonthlyYield,
    isMobile,
    onMonthClick,
}) => {
    const chartData = useMemo(() => {
        const dataMap: { [key: string]: { month: string; value: number; fullDate: Date; isCurrentMonth: boolean } } = {};
        const currentYear = getYear(currentDate);
        const currentMonthIndex = getMonth(currentDate);

        // Initialize data for the 12 months of the current year
        for (let i = 0; i < 12; i++) {
            const monthDate = new Date(currentYear, i, 1);
            const monthKey = format(monthDate, "MMM", { locale: ptBR });
            const isCurrentMonth = getMonth(monthDate) === currentMonthIndex && getYear(monthDate) === currentYear;
            // Start with projected monthly yield
            dataMap[monthKey] = { month: monthKey, value: projectedMonthlyYield, fullDate: monthDate, isCurrentMonth };
        }

        // Add revenues
        revenues.forEach(revenue => {
            const data = revenue.data;
            const revenueYear = Number(data.substring(0, 4));
            const revenueMonthIndex = Number(data.substring(5, 7)) - 1;

            if (revenueYear === currentYear) {
                const monthDate = new Date(currentYear, revenueMonthIndex, 1);
                const monthKey = format(monthDate, "MMM", { locale: ptBR });
                if (dataMap[monthKey]) {
                    dataMap[monthKey].value += revenue.valor;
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
                    dataMap[monthKey].value -= installment.valor_parcela;
                }
            }
        });

        return Object.values(dataMap)
            .sort((a, b) => a.fullDate.getTime() - b.fullDate.getTime())
            .map(d => ({ ...d, absValue: Math.abs(d.value) }));
    }, [revenues, expenseInstallments, currentDate, projectedMonthlyYield]);

    const allZero = chartData.every(d => d.value === 0);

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
                        const isCurrentMonth = entry.isCurrentMonth;
                        const color = isCurrentMonth
                            ? "#6D28D9" 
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
                                    <circle cx={x} cy={y + 18} r={2.5} fill="#7C3AED" />
                                )}
                            </g>
                        );
                    }}
                />
                <YAxis
                    hide={true}
                    domain={[0, 'dataMax']}
                />
                <Bar 
                    dataKey="absValue" 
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

                        const gradientId = `barGrad-yield-prem-${isCurrentMonth ? 'act' : 'inact'}`;
                        const sheenGradId = `barSheen-yield-prem-${isCurrentMonth ? 'act' : 'inact'}`;
                        const strokeGradId = `strokeGrad-yield-prem-${isCurrentMonth ? 'act' : 'inact'}`;

                        return (
                            <g>
                                <defs>
                                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                        {isCurrentMonth ? (
                                            <>
                                                <stop offset="0%" stopColor="#9F64F6" stopOpacity={0.98} />
                                                <stop offset="50%" stopColor="#7E3FE3" stopOpacity={0.98} />
                                                <stop offset="100%" stopColor="#6424C6" stopOpacity={1} />
                                            </>
                                        ) : (
                                            <>
                                                <stop offset="0%" stopColor="#C9A7FC" stopOpacity={0.72} />
                                                <stop offset="52%" stopColor="#AE81F7" stopOpacity={0.68} />
                                                <stop offset="100%" stopColor="#9662EE" stopOpacity={0.65} />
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
                                        <stop offset="100%" stopColor={isCurrentMonth ? "#8B5CF6" : "#C4B5FD"} stopOpacity={0.18} />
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

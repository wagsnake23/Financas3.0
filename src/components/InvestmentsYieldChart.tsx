import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip, BarChart, Bar, XAxis, YAxis, LabelList } from "recharts";
import { Tables } from "@/integrations/supabase/types";
import { Investment, AppCategory } from "@/types/finance";
import { cn, formatCurrency } from "@/lib/utils";
import { getCategoryColor } from "@/lib/categoryColors";
import DynamicIcon from "./DynamicIcon";
import { useMemo, useState } from "react";

interface InvestmentsYieldChartProps {
    investments: (Investment & { rentabilidade?: number; valorLiquido?: number; rendimentoMesTotal?: number })[];
    allSubcategories: AppCategory[];
    isMobile?: boolean;
}

const normalizeText = (value?: string | null) =>
    (value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

const isTesouroDiretoInvestment = (inv: Investment, category?: AppCategory): boolean => {
    const candidates = [category?.nome, category?.id, inv.nome];
    return candidates.some((text) => {
        const norm = normalizeText(text);
        return (
            norm.includes("tesouro") ||
            norm.includes("ntn-b") ||
            norm.includes("ntnb") ||
            /\blft\b/.test(norm) ||
            /\bltn\b/.test(norm)
        );
    });
};

export const InvestmentsYieldChart = ({ investments, allSubcategories, isMobile }: InvestmentsYieldChartProps) => {
    const [activeBarIndex, setActiveBarIndex] = useState<number | null>(null);
    const [tooltipY, setTooltipY] = useState(0);

    const handleBarSelect = (index: number, e?: React.PointerEvent) => {
        if (activeBarIndex === index) {
            setActiveBarIndex(null);
            return;
        }
        if (e && e.currentTarget) {
            const rect = (e.currentTarget as HTMLElement).closest('.bar-chart-container')?.getBoundingClientRect();
            if (rect) {
                setTooltipY(e.clientY - rect.top);
            }
        }
        setActiveBarIndex(index);
    };

    const chartData = useMemo(() => {
        const yieldByInvestment = investments.reduce((acc, inv) => {
            const category = allSubcategories.find(c => c.id === inv.nome);
            const isTesouro = isTesouroDiretoInvestment(inv, category);
            const name = isTesouro ? "Tesouro Direto" : (category?.nome || "Outros");
            const color = category
                ? getCategoryColor(category, allSubcategories)
                : (isTesouro ? "#22C55E" : `#${Math.floor(Math.random() * 16777215).toString(16)}`);
            const icone = isTesouro ? "brand:tesouro" : (category?.icone || "💰");

            // 1) Taxa diária (juros compostos 252 dias úteis)
            const annualRateDecimal = (inv.rentabilidade || 0) / 100;
            const dailyRate = Math.pow(1 + annualRateDecimal, 1 / 252) - 1;

            // 2) Truncar a taxa em 10 casas decimais (padrão financeiro)
            const dailyRateTruncated = Math.trunc(dailyRate * 1e10) / 1e10;

            // 3) Taxa mensal (21 dias úteis)
            const taxaMensal = Math.pow(1 + dailyRateTruncated, 21) - 1;

            // 4) Rendimento Mensal (usa o mesmo valor individual dos minicards e resumo)
            const monthYield = inv.rendimentoMesTotal !== undefined
                ? inv.rendimentoMesTotal
                : (inv.valorLiquido !== undefined ? inv.valorLiquido : inv.valor) * taxaMensal;

            if (!acc[name]) {
                acc[name] = { value: 0, color, icone };
            }
            acc[name].value += monthYield;
            return acc;
        }, {} as Record<string, { value: number; color: string; icone: string }>);

        // 5) Arredondamento Bancário Final (Round Half Even) para cada subcategoria
        return Object.entries(yieldByInvestment)
            .map(([name, data]) => {
                const rawValue = data.value;
                const decimals = 2;
                const m = Math.pow(10, decimals);
                const n = +(rawValue * m).toFixed(8);
                const i = Math.floor(n);
                const f = n - i;
                const e = 1e-8;

                const rounded = (f > 0.5 - e && f < 0.5 + e)
                    ? (i % 2 === 0 ? i : i + 1)
                    : Math.round(n);

                return {
                    name,
                    value: rounded / m,
                    color: data.color,
                    icone: data.icone
                };
            })
            .sort((a, b) => b.value - a.value);
    }, [investments, allSubcategories]);

    const totalYield = useMemo(() => chartData.reduce((acc, curr) => acc + curr.value, 0), [chartData]);
    const formattedTotalYield = formatCurrency(totalYield);

    if (chartData.length === 0) {
        return (
            <div className={cn(
                "card-yield p-6 flex flex-col items-center justify-center min-h-[200px]",
                isMobile && "px-3 py-5"
            )}>
                <h3 className="text-lg font-bold text-[#ea580c] tracking-tight mb-4">Receitas por Investimentos</h3>
                <p className="text-muted-foreground">Nenhum investimento registrado</p>
            </div>
        );
    }

    return (
        <div className={cn(
            "p-6 flex flex-col relative overflow-hidden rounded-[24px]",
            isMobile ? "px-3 py-5" : "h-full justify-between"
        )} style={{ 
            background: "linear-gradient(145deg, #F8FDF9 0%, #FFFFFF 55%, #F2FBF5 100%)",
            border: "1px solid rgba(234, 88, 12, 0.14)",
            backgroundClip: "padding-box",
            boxShadow: "0 2px 10px -2px rgba(15, 23, 42, 0.045), inset 0 1px 0 rgba(255, 255, 255, 0.96)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif"
        }}>
            {/* ILUMINAÇÃO TEMÁTICA */}
            <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at top right, rgba(251,146,60,.06), transparent 65%)", pointerEvents: "none", zIndex: 0, borderRadius: "inherit" }} />
            
            <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", height: "100%" }}>
                <div className="flex items-center gap-2.5 mb-6">
                    <div
                        className="h-6 w-1.5 rounded-full"
                        style={{ background: "linear-gradient(180deg, #FDBA74 0%, #EA580C 100%)" }}
                    />
                    <h3 className="text-[17px] font-semibold text-[#EA580C] tracking-[-0.02em]">Receitas por Investimentos</h3>
                </div>

                <div
                    className="w-full relative bar-chart-container"
                    style={{
                        height: isMobile
                            ? Math.max(200, chartData.length * 35)
                            : Math.max(300, chartData.length * 40)
                    }}
                >
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={chartData}
                            layout="vertical"
                            margin={{ left: isMobile ? 0 : 30, right: 45, top: 0, bottom: 0 }}
                            barGap={2}
                        >
                            <defs>
                                <linearGradient id="barGlassOverlayYield" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.34} />
                                    <stop offset="42%" stopColor="#FFFFFF" stopOpacity={0.05} />
                                    <stop offset="100%" stopColor="#0F172A" stopOpacity={0.14} />
                                </linearGradient>
                                <linearGradient id="barGlassStrokeYield" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.62} />
                                    <stop offset="50%" stopColor="#FFFFFF" stopOpacity={0.12} />
                                    <stop offset="100%" stopColor="#0F172A" stopOpacity={0.14} />
                                </linearGradient>
                            </defs>
                            <XAxis type="number" hide />
                            <YAxis
                                dataKey="name"
                                type="category"
                                width={isMobile ? 165 : 180}
                                axisLine={false}
                                tickLine={false}
                                tick={({ x, y, payload, index }) => {
                                    const item = chartData.find(d => d.name === payload.value);
                                    return (
                                        <g transform={`translate(${x},${y})`}
                                           className="cursor-pointer"
                                           onPointerDown={(e) => {
                                               e.stopPropagation();
                                               handleBarSelect(index, e as unknown as React.PointerEvent);
                                           }}
                                        >
                                            <foreignObject
                                                x={isMobile ? -165 : -180}
                                                y={-20}
                                                width={isMobile ? 162 : 175}
                                                height={40}
                                            >
                                                <div className="w-full flex flex-col items-end justify-center pr-0.5 select-none pointer-events-none" style={{ height: '40px' }}>
                                                    <div className="flex flex-row items-center justify-end gap-[8px] w-full">
                                                        <div className="text-right text-[12px] md:text-[12.5px] font-medium leading-[1.15] overflow-hidden break-words whitespace-normal text-slate-700 tracking-[-0.01em]" style={{ maxHeight: '2.3em' }}>
                                                            {String(payload.value)}
                                                        </div>
                                                        {(() => {
                                                            return (
                                                                <div className="shrink-0 flex items-center justify-center translate-y-[1px]" style={{ width: '18px', height: '18px' }}>
                                                                    {item?.icone ? (
                                                                        <DynamicIcon name={item.icone as string} className="w-[18px] h-[18px] object-contain shrink-0" style={{ width: '18px', height: '18px', objectFit: 'contain', flexShrink: 0 }} />
                                                                    ) : (
                                                                        <span className="text-[16px] leading-none drop-shadow-sm">📁</span>
                                                                    )}
                                                                </div>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>
                                            </foreignObject>
                                        </g>
                                    );
                                }}
                            />

                            <Bar
                                dataKey="value"
                                radius={[0, 10, 10, 0]}
                                barSize={isMobile ? 20 : 26}
                                className="cursor-pointer transition-all duration-300"
                                isAnimationActive={true}
                                shape={(props: any) => {
                                    const { x, y, width, height, index, payload } = props;
                                    if (!width || width <= 0 || !height || height <= 0) return null;
                                    const isActive = index === activeBarIndex;
                                    const opacity = isActive ? 1 : (activeBarIndex !== null ? 0.3 : 0.94);
                                    const rRight = Math.min(9, height / 2, width / 2);
                                    const rLeft = Math.min(3, height / 2, width / 2);
                                    const path = `M${x + rLeft},${y} L${x + width - rRight},${y} A${rRight},${rRight} 0 0,1 ${x + width},${y + rRight} L${x + width},${y + height - rRight} A${rRight},${rRight} 0 0,1 ${x + width - rRight},${y + height} L${x + rLeft},${y + height} A${rLeft},${rLeft} 0 0,1 ${x},${y + height - rLeft} L${x},${y + rLeft} A${rLeft},${rLeft} 0 0,1 ${x + rLeft},${y} Z`;
                                    return (
                                        <g
                                            className="cursor-pointer transition-opacity duration-300"
                                            style={{ opacity }}
                                            onPointerDown={(e) => {
                                                e.stopPropagation();
                                                handleBarSelect(index, e as unknown as React.PointerEvent);
                                            }}
                                        >
                                            <path d={path} fill={payload.color} />
                                            <path d={path} fill="url(#barGlassOverlayYield)" stroke="url(#barGlassStrokeYield)" strokeWidth="1" />
                                        </g>
                                    );
                                }}
                            >
                                <LabelList
                                    dataKey="value"
                                    position="right"
                                    content={(props: any) => {
                                        const { x, y, width, value, index } = props;
                                        const percentage = totalYield > 0
                                            ? `${((value / totalYield) * 100).toFixed(1)}%`
                                            : "0%";
                                        return (
                                            <text
                                                x={x + width + 10}
                                                y={y + (isMobile ? 14 : 18)}
                                                fill={index === activeBarIndex ? "#EA580C" : "#475569"}
                                                fontSize={isMobile ? 11 : 12}
                                                fontWeight={600}
                                                className="cursor-pointer select-none transition-all duration-300"
                                                style={{
                                                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                                    fontVariantNumeric: "tabular-nums"
                                                }}
                                                onPointerDown={(e) => {
                                                    e.stopPropagation();
                                                    handleBarSelect(index, e as unknown as React.PointerEvent);
                                                }}
                                            >
                                                {percentage}
                                            </text>
                                        );
                                    }}
                                />
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>

                    {/* Custom Absolute Tooltip */}
                    {activeBarIndex !== null && chartData[activeBarIndex] && (
                        <div
                            className="absolute pointer-events-none z-50 animate-in zoom-in-95 duration-200"
                            style={{
                                top: tooltipY,
                                left: isMobile ? '50%' : '70%',
                                transform: 'translate(-50%, -100%) translateY(-20px)',
                            }}
                        >
                            <div className="bg-white/95 backdrop-blur-md pt-[9px] pb-3 px-[11px] shadow-[0_8px_24px_rgba(15,23,42,0.10)] border border-slate-200/80 rounded-2xl max-w-[190px] relative" style={{ WebkitBackdropFilter: 'blur(10px)' }}>
                                <div className="flex items-center gap-2 mb-1.5">
                                    <div className="flex items-center justify-center shrink-0 drop-shadow-sm">
                                        {chartData[activeBarIndex].icone ? (
                                            <DynamicIcon 
                                                name={chartData[activeBarIndex].icone as string} 
                                                className="w-[20px] h-[20px] object-contain" 
                                                style={{ width: '20px', height: '20px', objectFit: 'contain' }}
                                            />
                                        ) : (
                                            <span className="text-xl drop-shadow-sm">📁</span>
                                        )}
                                    </div>
                                    <div className="flex flex-col">
                                        <span className="text-sm font-semibold text-slate-800 leading-tight line-clamp-2" style={{ wordBreak: 'break-word' }}>{chartData[activeBarIndex].name}</span>
                                    </div>
                                </div>
                                <div className="flex items-baseline gap-1.5 pt-1 border-t border-slate-100">
                                    <span className="text-[15px] font-bold text-[#EA580C] tracking-tight tabular-nums">
                                        {formatCurrency(chartData[activeBarIndex].value)}
                                    </span>
                                    <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                                        ({totalYield > 0 ? ((chartData[activeBarIndex].value / totalYield) * 100).toFixed(1) : "0.0"}%)
                                    </span>
                                </div>
                                {/* Seta indicadora (Arrow) */}
                                <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white/95 border-b border-r border-slate-200/80 transform rotate-45" />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {!isMobile && (
                <div className="mt-8 pt-6 border-t border-slate-200/60 flex items-end justify-between relative z-[1]">
                    <div>
                        <p className="text-sm font-medium text-slate-500 mb-1">Rendimento Mensal Total</p>
                        <p className="text-3xl font-bold text-[#EA580C] tracking-[-0.025em] tabular-nums">{formattedTotalYield}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="rounded-xl bg-orange-50/90 border border-orange-200/70 p-2 text-[#EA580C]">
                            <DynamicIcon name="TrendingUp" className="h-6 w-6" />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

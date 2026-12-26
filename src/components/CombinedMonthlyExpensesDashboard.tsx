import React, { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import DynamicIcon from "./DynamicIcon";
import { PieChart, Pie, Cell, Sector, ResponsiveContainer, Legend, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Label, LabelList } from "recharts";
import { Transaction, AppCategory } from "@/types/finance";
import { Tables } from "@/integrations/supabase/types";
import { format, addMonths, subMonths, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn, formatCurrency } from "@/lib/utils";
import { getCategoryColor, TRANSPORTE_THEME } from "@/lib/categoryColors";
import { getYear, setYear, startOfYear, endOfYear } from "date-fns";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// Helper for subcategory grouping logic
const groupSubcategories = (data: any[], limit: number) => {
  const sorted = [...data].sort((a, b) => b.value - a.value);
  if (sorted.length <= limit) return sorted;

  const top = sorted.slice(0, limit);
  const others = sorted.slice(limit);
  const totalOthers = others.reduce((acc, curr) => acc + curr.value, 0);

  return [
    ...top,
    {
      name: "Outros",
      value: totalOthers,
      color: "#94a3b8",
      icone: "📁"
    }
  ];
};

const adjustHexColor = (hex: string, amount: number): string => {
  if (!hex || !hex.startsWith("#") || (hex.length !== 7 && hex.length !== 4)) {
    return hex;
  }
  const fullHex =
    hex.length === 4
      ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
      : hex;
  const num = parseInt(fullHex.slice(1), 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
};

interface CombinedMonthlyExpensesDashboardProps {
  allRevenues: Tables<'receitas'>[]; // Todas as receitas, não filtradas por mês
  allExpenseInstallments: (Tables<'despesas_parcelas'> & { despesas: Pick<Tables<'despesas'>, 'categoria_id' | 'id' | 'user_id' | 'descricao' | 'forma_pagamento' | 'tipo_pagamento' | 'cartao_id' | 'is_recurring_master' | 'numero_parcelas'> | null })[]; // Todas as parcelas, não filtradas por mês
  allCategories: AppCategory[];
  isLoading: boolean; // Loading geral do componente pai
  isMobile?: boolean;
}

export const CombinedMonthlyExpensesDashboard: React.FC<CombinedMonthlyExpensesDashboardProps> = ({
  allRevenues,
  allExpenseInstallments,
  allCategories,
  isLoading,
  isMobile,
}) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [viewMode, setViewMode] = useState<"monthly" | "annual">("monthly");
  const [activePieIndex, setActivePieIndex] = useState<number | null>(null);
  const [activeBarIndex, setActiveBarIndex] = useState<number | null>(null);
  const [tooltipY, setTooltipY] = useState<number>(0);

  const handlePreviousMonth = () => {
    setCurrentMonth(prev => subMonths(prev, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(prev => addMonths(prev, 1));
  };

  const handlePreviousYear = () => {
    setCurrentMonth(prev => subMonths(prev, 12));
  };

  const handleNextYear = () => {
    setCurrentMonth(prev => addMonths(prev, 12));
  };

  const startOfCurrentMonth = startOfMonth(currentMonth);
  const endOfCurrentMonth = endOfMonth(currentMonth);

  // Filtrar parcelas de despesas para o mês selecionado internamente ou para o ano todo
  const filteredExpenseInstallments = useMemo(() => {
    if (viewMode === "monthly") {
      const startStr = format(startOfMonth(currentMonth), "yyyy-MM-01");
      const nextMonthStartStr = format(addMonths(startOfMonth(currentMonth), 1), "yyyy-MM-01");

      return allExpenseInstallments.filter(p => {
        const vencimentoDate = p.vencimento.substring(0, 10);
        return vencimentoDate >= startStr && vencimentoDate < nextMonthStartStr;
      });
    } else {
      const yearStr = format(currentMonth, "yyyy");
      return allExpenseInstallments.filter(p => {
        return p.vencimento.startsWith(yearStr);
      });
    }
  }, [allExpenseInstallments, currentMonth, viewMode]);

  // Calcular totais de resumo (Pago/Pendente)
  const { totalPaid, totalPending } = useMemo(() => {
    if (isLoading) {
      return { totalPaid: 0, totalPending: 0 };
    }

    let paid = 0;
    let pending = 0;

    filteredExpenseInstallments.forEach(installment => {
      if (installment.pago) {
        paid += installment.valor_parcela;
      } else {
        pending += installment.valor_parcela;
      }
    });

    return { totalPaid: paid, totalPending: pending };
  }, [filteredExpenseInstallments, isLoading]);

  // Preparar dados para o Gráfico de Pizza
  const expensesForPieChart = useMemo(() => {
    // Precisamos reconstruir o tipo Transaction a partir de expenseInstallments para o gráfico de pizza
    return filteredExpenseInstallments.map(p => ({
      id: p.id,
      type: "expense" as "expense", // Cast explícito
      amount: p.valor_parcela,
      date: p.vencimento,
      category: p.despesas?.categoria_id || "outros_diversos",
      description: p.despesas?.descricao || "Despesa",
      status: p.pago ? 'Recebida' : 'Pendente',
      installmentNumber: p.numero_parcela,
      totalInstallments: p.despesas?.numero_parcelas, // Assumindo que despesas pai tem total_installments
      forma_pagamento: p.despesas?.forma_pagamento,
      cartao_id: p.despesas?.cartao_id,
      despesa_id: p.despesas?.id,
      is_recurring_master: Boolean(p.despesas?.is_recurring_master),
      recurrence_id: p.despesas?.id ?? null,
      recurrence_day: null,
      tipo_pagamento: p.despesas?.tipo_pagamento,
    }));
  }, [filteredExpenseInstallments]);

  const expensesByCategory = useMemo(() => {
    return expensesForPieChart
      .filter(t => t.type === "expense")
      .reduce((acc, transaction) => {
        const subcategory = allCategories.find(c => c.id === transaction.category);
        let parentCategory: AppCategory | undefined;

        if (subcategory && subcategory.parent_id) {
          parentCategory = allCategories.find(c => c.id === subcategory.parent_id);
        }

        const displayCategoryName = parentCategory?.nome || subcategory?.nome || "Outros";
        const displayCategoryColor = subcategory ? getCategoryColor(subcategory, allCategories) : (parentCategory ? getCategoryColor(parentCategory, allCategories) : "hsl(215, 15%, 50%)");
        const displayCategoryIcon = parentCategory?.icone || subcategory?.icone || "📁";

        if (!acc[displayCategoryName]) {
          acc[displayCategoryName] = { value: 0, color: displayCategoryColor, icone: displayCategoryIcon };
        }
        acc[displayCategoryName].value += transaction.amount;
        return acc;
      }, {} as Record<string, { value: number; color: string; icone: string }>);
  }, [expensesForPieChart, allCategories]);

  const expensesBySubcategory = useMemo(() => {
    return expensesForPieChart
      .filter(t => t.type === "expense")
      .reduce((acc, transaction) => {
        const subcategory = allCategories.find(c => c.id === transaction.category);

        const name = subcategory?.nome || "Outros";
        const color = subcategory ? getCategoryColor(subcategory, allCategories) : "hsl(215, 15%, 50%)";
        const icon = subcategory?.icone || "📁";

        if (!acc[name]) {
          acc[name] = { value: 0, color, icone: icon };
        }
        acc[name].value += transaction.amount;
        return acc;
      }, {} as Record<string, { value: number; color: string; icone: string }>);
  }, [expensesForPieChart, allCategories]);

  const chartData = useMemo(() => {
    return Object.entries(expensesByCategory).map(([name, data]) => ({
      name,
      value: data.value,
      color: data.color,
      icone: data.icone,
    })).sort((a, b) => b.value - a.value);
  }, [expensesByCategory]);

  const subcategoryChartData = useMemo(() => {
    const rawData = Object.entries(expensesBySubcategory).map(([name, data]) => ({
      name,
      value: data.value,
      color: data.color,
      icone: data.icone,
    }));

    const limit = isMobile ? rawData.length : 25; // Top 25 for desktop to avoid too long cards
    return groupSubcategories(rawData, limit);
  }, [expensesBySubcategory, isMobile]);

  const totalMonthlyExpense = useMemo(() => {
    return chartData.reduce((sum, item) => sum + item.value, 0);
  }, [chartData]);

  // Donut Chart Helpers
  const handleSelect = (index: number) => {
    setActivePieIndex(prev => prev === index ? null : index);
  };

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

  const renderActivePieShape = (props: any) => {
    const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, midAngle } = props;
    const RADIAN = Math.PI / 180;
    const sin = Math.sin(-RADIAN * midAngle);
    const cos = Math.cos(-RADIAN * midAngle);
    const offset = 7;
    const mx = cx + offset * cos;
    const my = cy + offset * sin;

    return (
      <g>
        <Sector
          cx={mx}
          cy={my}
          innerRadius={innerRadius}
          outerRadius={outerRadius + 5}
          startAngle={startAngle}
          endAngle={endAngle}
          fill={fill}
          style={{
            filter: isMobile
              ? 'drop-shadow(0 4px 8px rgba(15, 23, 42, 0.14))'
              : 'drop-shadow(0 6px 12px rgba(0,0,0,0.18))',
            transition: 'all 0.25s ease-out'
          }}
        />
        {/* Camada de relevo sutil (efeito de luz superior) */}
        <Sector
          cx={mx}
          cy={my}
          innerRadius={innerRadius + 2}
          outerRadius={outerRadius + 4}
          startAngle={startAngle + 1}
          endAngle={endAngle - 1}
          fill="rgba(255, 255, 255, 0.12)"
          style={{ pointerEvents: 'none', transition: 'all 0.25s ease-out' }}
        />
      </g>
    );
  };

  const renderPieLabel = (props: any) => {
    const { cx, cy, midAngle, innerRadius, outerRadius, percent, index } = props;
    const RADIAN = Math.PI / 180;
    // Labels mais próximos da borda (offset menor que antes)
    const radius = outerRadius + (isMobile ? 12 : 18);
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);
    const isActive = index === activePieIndex;

    return (
      <text
        x={x}
        y={y}
        fill={isActive ? "#1E6BCE" : "#64748b"}
        textAnchor={x > cx ? 'start' : 'end'}
        dominantBaseline="central"
        className={cn(
          "text-[10px] md:text-[11px] font-black cursor-pointer select-none transition-all duration-200",
          isActive && "text-[12px] md:text-[13px]"
        )}
        style={{ pointerEvents: 'auto' }}
        onPointerDown={(e) => {
          e.stopPropagation();
          handleSelect(index);
        }}
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  const getLegendItemTokens = (color: string, isActive: boolean) => {
    const isHex = color.startsWith("#");
    const isTransporteEntry = color === TRANSPORTE_THEME.primary;
    const badgeBg = isActive
      ? isTransporteEntry
        ? "#DDF3F6"
        : isHex
          ? `${color}20`
          : "rgba(100, 116, 139, 0.18)"
      : isTransporteEntry
        ? TRANSPORTE_THEME.softBg
        : isHex
          ? `${color}14`
          : "rgba(100, 116, 139, 0.12)";
    const badgeBorder = isActive
      ? isTransporteEntry
        ? "#9ED8DF"
        : isHex
          ? `${color}45`
          : "rgba(100, 116, 139, 0.35)"
      : isTransporteEntry
        ? TRANSPORTE_THEME.border
        : isHex
          ? `${color}30`
          : "rgba(100, 116, 139, 0.25)";
    const badgeShadow = isHex
      ? `0 1.5px 3px -1px ${color}20, 0 1px 1.5px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.85), inset 0 -1px 0 ${color}14`
      : "0 1.5px 3px -1px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.85)";
    const rowStyle: React.CSSProperties = {
      "--legend-hover-bg": isTransporteEntry
        ? `${TRANSPORTE_THEME.softBg}CC`
        : isHex
          ? `${color}0D`
          : "rgba(255, 255, 255, 0.65)",
      ...(isActive
        ? {
            backgroundColor: isTransporteEntry
              ? TRANSPORTE_THEME.softBg
              : isHex
                ? `${color}10`
                : "rgba(255, 255, 255, 0.9)",
            borderColor: isTransporteEntry
              ? TRANSPORTE_THEME.border
              : isHex
                ? `${color}2E`
                : "#E2E8F0",
          }
        : {}),
    } as React.CSSProperties;

    return { badgeBg, badgeBorder, badgeShadow, rowStyle };
  };

  if (isLoading) {
    return (
      <Card className={cn("p-6 animate-fade-in rounded-xl shadow-sm", isMobile ? "h-48" : "h-60 flex items-center justify-center")}>
        <div className={cn("animate-pulse text-muted-foreground", "font-roboto")}>Carregando dados mensais...</div>
      </Card>
    );
  }

  const renderPeriodToggle = () => (
    <ToggleGroup
      type="single"
      value={viewMode}
      onValueChange={(v) => v && setViewMode(v as "monthly" | "annual")}
      className="flex items-center justify-between p-[3px] rounded-full transition-all h-9 w-[135px] border border-[#D4E2F3] bg-[#F1F6FC]/90"
      style={{
        boxShadow:
          "inset 0 1.5px 2.5px rgba(30, 58, 110, 0.05), 0 2px 6px -2px rgba(37, 99, 235, 0.10), 0 1px 0 rgba(255, 255, 255, 0.9)",
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
      }}
    >
      <ToggleGroupItem
        value="monthly"
        className="rounded-full flex-1 text-[12px] font-medium tracking-[-0.01em] h-7 transition-all bg-transparent text-[#5B6E87] hover:text-[#1E293B] hover:bg-white/60 data-[state=on]:text-white data-[state=on]:font-semibold"
        style={
          viewMode === "monthly"
            ? {
                background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)",
                boxShadow:
                  "0 2px 5px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
              }
            : undefined
        }
      >
        Mês
      </ToggleGroupItem>
      <ToggleGroupItem
        value="annual"
        className="rounded-full flex-1 text-[12px] font-medium tracking-[-0.01em] h-7 transition-all bg-transparent text-[#5B6E87] hover:text-[#1E293B] hover:bg-white/60 data-[state=on]:text-white data-[state=on]:font-semibold"
        style={
          viewMode === "annual"
            ? {
                background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)",
                boxShadow:
                  "0 2px 5px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
              }
            : undefined
        }
      >
        Ano
      </ToggleGroupItem>
    </ToggleGroup>
  );

  const renderPeriodNavigator = (extraClassName?: string) => (
    <div
      className={cn(
        "flex items-center justify-between p-[3px] rounded-full transition-all h-9 w-[135px] border border-[#D4E2F3] bg-[#F1F6FC]/90 cursor-default select-none",
        extraClassName
      )}
      style={{
        boxShadow:
          "inset 0 1.5px 2.5px rgba(30, 58, 110, 0.05), 0 2px 6px -2px rgba(37, 99, 235, 0.10), 0 1px 0 rgba(255, 255, 255, 0.9)",
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
      }}
    >
      <button
        type="button"
        onClick={viewMode === "monthly" ? handlePreviousMonth : handlePreviousYear}
        className="text-white rounded-full p-0 h-7 w-7 shrink-0 flex items-center justify-center transition-all hover:brightness-105 active:scale-95"
        style={{
          background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)",
          boxShadow:
            "0 2px 5px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
        }}
        aria-label={viewMode === "monthly" ? "Mês anterior" : "Ano anterior"}
      >
        <DynamicIcon name="ChevronLeft" className="h-3.5 w-3.5 text-white" strokeWidth={2.75} />
      </button>
      <span className="text-[12px] font-bold text-[#1D5CC2] px-1 flex-1 text-center uppercase tracking-[-0.01em] leading-none whitespace-nowrap">
        {viewMode === "monthly"
          ? format(currentMonth, "MMM / y", { locale: ptBR }).replace(".", "")
          : format(currentMonth, "yyyy", { locale: ptBR })}
      </span>
      <button
        type="button"
        onClick={viewMode === "monthly" ? handleNextMonth : handleNextYear}
        className="text-white rounded-full p-0 h-7 w-7 shrink-0 flex items-center justify-center transition-all hover:brightness-105 active:scale-95"
        style={{
          background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)",
          boxShadow:
            "0 2px 5px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
        }}
        aria-label={viewMode === "monthly" ? "Próximo mês" : "Próximo ano"}
      >
        <DynamicIcon name="ChevronRight" className="h-3.5 w-3.5 text-white" strokeWidth={2.75} />
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <Card className={cn(
        "p-6 animate-slide-up rounded-[32px] border border-white/20 bg-white/75 backdrop-blur-[10px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]",
        isMobile && "p-0 bg-transparent shadow-none border-0 backdrop-blur-none"
      )} style={{ WebkitBackdropFilter: 'blur(10px)' }}>
        {!isMobile && (
          <div className="flex items-center justify-between mb-8 px-2">
            {renderPeriodNavigator()}

            {renderPeriodToggle()}
          </div>
        )}



        {/* Gráficos */}
        <div className={cn("grid grid-cols-1 lg:grid-cols-2 gap-8", isMobile && "gap-4")}>
          {/* Donut de Categorias */}
          <div className={cn(
            "relative overflow-hidden px-4 rounded-[24px] border border-blue-100 card-fatura shadow-[0_4px_12px_rgba(0,0,0,0.03)]",
            isMobile ? "pt-3 pb-5 px-3" : "pt-4 pb-6 px-6"
          )} style={{ background: "linear-gradient(180deg, #FFFFFF 0%, #FAFBFC 100%)" }}>
            {/* Overlay sutil para clarear o azul sem escondê-lo */}
            <div className="absolute inset-0 bg-white/40 pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2 mt-1">
                  <div className="h-8 w-2 bg-primary rounded-full shadow-[0_0_12px_rgba(59,130,246,0.3)]" />
                  <h3 className="text-lg font-bold text-[#1E6BCE] tracking-tight">Despesas por Categoria</h3>
                </div>

                {isMobile && (
                  <div className="flex flex-col items-center gap-2">
                    {renderPeriodToggle()}

                    {renderPeriodNavigator("mt-1")}
                  </div>
                )}
              </div>

              {/* Legenda Fixa (Active Item Summary) - Moved outside flex for full width on desktop */}
              {!isMobile && (
                <div className="mt-4 mb-[10px] h-20 relative overflow-hidden">
                  <div className={cn(
                    "flex items-center gap-2 pl-4 pr-5 py-3.5 rounded-xl transition-all duration-300 border border-transparent w-full",
                    activePieIndex !== null ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0 pointer-events-none"
                  )}
                    style={{
                      backgroundColor:
                        activePieIndex !== null
                          ? chartData[activePieIndex]?.color === TRANSPORTE_THEME.primary
                            ? TRANSPORTE_THEME.softBg
                            : `${chartData[activePieIndex]?.color}15`
                          : 'transparent',
                      borderColor:
                        activePieIndex !== null
                          ? chartData[activePieIndex]?.color === TRANSPORTE_THEME.primary
                            ? TRANSPORTE_THEME.border
                            : `${chartData[activePieIndex]?.color}30`
                          : 'transparent'
                    }}>
                    {activePieIndex !== null && (
                      <>
                        <span className="text-3xl drop-shadow-md">{chartData[activePieIndex]?.icone}</span>
                        <div className="flex flex-col mr-2">
                          <span className="text-[11px] font-black uppercase text-gray-500/80 tracking-wider leading-none mb-0.5">Categoria</span>
                          <span className="font-bold text-gray-800 text-[18px] leading-tight tracking-tight">{chartData[activePieIndex]?.name}</span>
                        </div>
                        <div className="ml-auto flex flex-col items-end">
                          <span className="text-[16px] font-black text-[#1E6BCE] tracking-tighter leading-none">
                            {formatCurrency(chartData[activePieIndex]?.value)}
                          </span>
                          <span className="text-xs font-black text-gray-500/70 mt-0.5">
                            {((chartData[activePieIndex]?.value / totalMonthlyExpense) * 100).toFixed(1)}% do total
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                  {activePieIndex === null && (
                    <div className="flex items-center justify-center h-full text-xs font-black uppercase tracking-widest text-gray-400/60 animate-pulse">
                      Selecione uma categoria no gráfico abaixo
                    </div>
                  )}
                </div>
              )}





              {chartData.length === 0 ? (
                <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
                  <DynamicIcon name="PieChart" className="h-12 w-12 mb-2 opacity-20" />
                  <p className="text-sm font-medium">Nenhuma despesa para este período</p>
                </div>
              ) : (
                <div
                  className={cn(
                    "w-full outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 cursor-pointer",
                    "select-none [&_*]:outline-none [&_*]:focus:outline-none [&_*]:focus-visible:outline-none",
                    isMobile ? "h-[320px]" : "h-[480px]"
                  )}
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart
                      margin={{ top: 10, right: 25, left: 25, bottom: 0 }}
                      style={{ outline: 'none' }}
                    >
                      <defs>
                        <filter id="shadow3d" x="-20%" y="-20%" width="140%" height="140%">
                          <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="blur" />
                          <feOffset in="blur" dx="2" dy="4" result="offsetBlur" />
                          <feFlood floodColor="#000" floodOpacity="0.2" result="offsetColor" />
                          <feComposite in="offsetColor" in2="offsetBlur" operator="in" result="offsetBlur" />
                          <feBlend in="SourceGraphic" in2="offsetBlur" mode="normal" />
                        </filter>
                        <linearGradient id="pieGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="rgba(255,255,255,0.2)" />
                          <stop offset="100%" stopColor="rgba(0,0,0,0.1)" />
                        </linearGradient>
                        {isMobile && (
                          <>
                            <filter id="mobileDonut3d" x="-15%" y="-15%" width="130%" height="130%">
                              <feGaussianBlur in="SourceAlpha" stdDeviation="1.8" result="blur" />
                              <feOffset in="blur" dx="0" dy="2" result="offsetBlur" />
                              <feFlood floodColor="#0F172A" floodOpacity="0.11" result="shadowColor" />
                              <feComposite in="shadowColor" in2="offsetBlur" operator="in" result="softShadow" />
                              <feMerge>
                                <feMergeNode in="softShadow" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>
                            {chartData.map((entry, index) => (
                              <linearGradient
                                key={`mobilePieGrad-${index}`}
                                id={`mobilePieGrad-${index}`}
                                x1="0"
                                y1="0"
                                x2="1"
                                y2="1"
                              >
                                <stop offset="0%" stopColor={adjustHexColor(entry.color, 18)} />
                                <stop offset="52%" stopColor={entry.color} />
                                <stop offset="100%" stopColor={adjustHexColor(entry.color, -16)} />
                              </linearGradient>
                            ))}
                          </>
                        )}
                      </defs>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy={isMobile ? "50%" : "35%"}
                        innerRadius={isMobile ? "55%" : "45%"}
                        outerRadius={isMobile ? "78%" : "65%"}
                        paddingAngle={5}
                        dataKey="value"
                        animationBegin={0}
                        animationDuration={1500}
                        activeIndex={activePieIndex ?? undefined}
                        activeShape={renderActivePieShape}
                        label={renderPieLabel}
                        labelLine={false}
                        stroke="none"
                        isAnimationActive={true}
                        onClick={(_, index) => handleSelect(index)}
                      >
                        {chartData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={isMobile ? `url(#mobilePieGrad-${index})` : entry.color}
                            filter={isMobile ? "url(#mobileDonut3d)" : "url(#shadow3d)"}
                            stroke={isMobile ? "rgba(255, 255, 255, 0.42)" : "none"}
                            strokeWidth={isMobile ? 0.75 : 0}
                            className="transition-all duration-300 cursor-pointer outline-none"
                            style={
                              isMobile
                                ? undefined
                                : { filter: 'drop-shadow(0px 4px 8px rgba(0,0,0,0.15))' }
                            }
                          />
                        ))}
                        <Label
                          content={({ viewBox }) => {
                            const { cx, cy } = viewBox as any;
                            if (isMobile) {
                              const formattedTotal = formatCurrency(totalMonthlyExpense);
                              const totalMatch = formattedTotal.match(/^(-?\s*R\$)\s*(.*)$/);
                              const totalPrefix = totalMatch ? totalMatch[1] : "R$";
                              const totalNumber = totalMatch ? totalMatch[2] : formattedTotal;

                              return (
                                <g style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}>
                                  <circle
                                    cx={cx}
                                    cy={cy}
                                    r="50"
                                    fill="white"
                                    fillOpacity="0.68"
                                    style={{ filter: 'blur(2px)' }}
                                  />
                                  <text
                                    x={cx}
                                    y={cy - 12}
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    className="fill-[#8A929E] text-[10px] font-medium uppercase tracking-[0.22em]"
                                  >
                                    TOTAL
                                  </text>
                                  <text
                                    x={cx}
                                    y={cy + 9}
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                  >
                                    <tspan className="fill-[#64748B] text-[11.5px] font-medium">
                                      {totalPrefix}{" "}
                                    </tspan>
                                    <tspan className="fill-[#1E293B] text-[18px] font-semibold tracking-[-0.02em]">
                                      {totalNumber}
                                    </tspan>
                                  </text>
                                </g>
                              );
                            }

                            return (
                              <g>
                                <circle cx={cx} cy={cy} r="60" fill="white" fillOpacity="0.6" style={{ filter: 'blur(2px)' }} />
                                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
                                  <tspan x={cx} dy="-0.6em" className="fill-gray-400 text-[10px] font-black uppercase tracking-[0.2em]">
                                    Total
                                  </tspan>
                                  <tspan x={cx} dy="1.2em" className="fill-gray-800 text-xl font-black tracking-tighter">
                                    {formatCurrency(totalMonthlyExpense)}
                                  </tspan>
                                </text>
                              </g>
                            );
                          }}
                        />
                      </Pie>
                      <Tooltip content={<></>} />
                    </PieChart>
                  </ResponsiveContainer>

                  {/* Legenda Customizada - Fora do SVG para ocupar seu próprio espaço */}
                  {!isMobile && (
                    <div className="mt-[-80px] px-4 space-y-1 pb-4">
                      {chartData.map((entry, index) => {
                        const percentage = ((entry.value / totalMonthlyExpense) * 100).toFixed(0);
                        const isActive = index === activePieIndex;
                        const { badgeBg, badgeBorder, badgeShadow, rowStyle } = getLegendItemTokens(
                          entry.color,
                          isActive
                        );

                        return (
                          <div 
                            key={`legend-${index}`}
                            onClick={() => handleSelect(index)}
                            className={cn(
                              "flex items-center gap-4 py-1 px-3 rounded-xl transition-[background-color,border-color,box-shadow] duration-200 cursor-pointer border border-transparent",
                              isActive
                                ? "shadow-[0_3px_12px_rgba(15,23,42,0.05)]"
                                : "hover:bg-[var(--legend-hover-bg)]"
                            )}
                            style={rowStyle}
                          >
                            {/* Bolinha da Cor */}
                            <div 
                              className="w-3 h-3 rounded-full shadow-[0_0_8px_rgba(0,0,0,0.1)] shrink-0"
                              style={{ backgroundColor: entry.color }}
                            />
                            
                            {/* Ícone Emoji */}
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 flex-shrink-0">
                              <DynamicIcon name={entry.icone} className="w-5 h-5 drop-shadow-sm" />
                            </div>
                            
                            {/* Nome da Categoria */}
                            <span
                              className={cn(
                                "text-[15px] flex-1 tracking-[-0.01em] truncate",
                                isActive ? "font-bold" : "font-semibold"
                              )}
                              style={{ color: entry.color }}
                            >
                              {entry.name}
                            </span>
                            
                            {/* Valor e Porcentagem */}
                            <div className="flex items-center gap-3 shrink-0">
                              <span
                                className="text-[13.5px] font-semibold tabular-nums tracking-[-0.01em]"
                                style={{ color: entry.color }}
                              >
                                {formatCurrency(entry.value)}
                              </span>
                              <span
                                className="inline-flex items-center justify-center min-w-[44px] px-2.5 py-0.5 rounded-[10px] text-[12.5px] font-bold tabular-nums leading-tight border transition-[background-color,border-color,box-shadow] duration-200"
                                style={{
                                  backgroundColor: badgeBg,
                                  borderColor: badgeBorder,
                                  color: entry.color,
                                  boxShadow: badgeShadow,
                                }}
                              >
                                {percentage}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Card Inferior de Categoria Selecionada - Mobile Only */}
              {isMobile && (() => {
                const selectedEntry = activePieIndex !== null ? chartData[activePieIndex] : null;
                const selectedColor = selectedEntry?.color || "#1E6BCE";
                const isSelectedHex = selectedColor.startsWith("#");
                const isSelectedTransporte = selectedColor === TRANSPORTE_THEME.primary;
                const formattedSelectedValue = selectedEntry ? formatCurrency(selectedEntry.value) : "";
                const currencyMatch = formattedSelectedValue.match(/^(-?\s*R\$)\s*(.*)$/);
                const currencyPrefix = currencyMatch ? currencyMatch[1] : "R$";
                const currencyNumber = currencyMatch ? currencyMatch[2] : formattedSelectedValue;
                const selectedPercentage =
                  selectedEntry && totalMonthlyExpense > 0
                    ? ((selectedEntry.value / totalMonthlyExpense) * 100).toFixed(1)
                    : "0.0";

                return (
                  <div className="mt-3 min-h-[78px] relative -mb-2 flex items-center">
                    {selectedEntry ? (
                      <div
                        className="w-full flex items-center gap-3 px-3.5 py-3 rounded-[16px] transition-[background,border-color,box-shadow,opacity,transform] duration-250 animate-in fade-in slide-in-from-bottom-1"
                        style={{
                          background: isSelectedTransporte
                            ? `linear-gradient(135deg, ${TRANSPORTE_THEME.softBg} 0%, #F4FCFD 58%, #FFFFFF 100%)`
                            : isSelectedHex
                              ? `linear-gradient(135deg, ${selectedColor}16 0%, ${selectedColor}0A 58%, #FFFFFF 100%)`
                              : "linear-gradient(135deg, rgba(100, 116, 139, 0.12) 0%, rgba(100, 116, 139, 0.05) 58%, #FFFFFF 100%)",
                          border: isSelectedTransporte
                            ? `1px solid ${TRANSPORTE_THEME.border}`
                            : isSelectedHex
                              ? `1px solid ${selectedColor}33`
                              : "1px solid rgba(100, 116, 139, 0.25)",
                          boxShadow: isSelectedHex
                            ? `0 2.5px 8px -3px ${selectedColor}17, 0 1px 2.5px rgba(15, 23, 42, 0.028), inset 0 1px 0 rgba(255, 255, 255, 0.92), inset 0 -1px 0 ${selectedColor}12`
                            : "0 2.5px 8px -3px rgba(15, 23, 42, 0.055), inset 0 1px 0 rgba(255, 255, 255, 0.92)",
                          fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                        }}
                      >
                        <div className="w-9 h-9 flex items-center justify-center shrink-0">
                          <DynamicIcon
                            name={selectedEntry.icone}
                            className="w-[26px] h-[26px] text-[26px] leading-none"
                            style={{
                              filter:
                                "drop-shadow(0 2px 2.5px rgba(15, 23, 42, 0.16)) drop-shadow(0 0.5px 0.5px rgba(255, 255, 255, 0.55))",
                            }}
                          />
                        </div>

                        <div className="flex flex-col flex-1 min-w-0 justify-center">
                          <span className="text-[10px] font-semibold uppercase text-[#8A929E] tracking-[0.08em] leading-none mb-1">
                            Categoria
                          </span>
                          <span
                            className="text-[16px] font-semibold leading-tight tracking-[-0.015em] truncate"
                            style={{ color: selectedColor }}
                          >
                            {selectedEntry.name}
                          </span>
                        </div>

                        <div className="ml-auto flex flex-col items-end justify-center shrink-0">
                          <div className="inline-flex items-baseline gap-1 leading-none">
                            <span
                              className="text-[12px] font-medium opacity-85"
                              style={{ color: selectedColor }}
                            >
                              {currencyPrefix}
                            </span>
                            <span
                              className="text-[16.5px] font-semibold tabular-nums tracking-[-0.02em]"
                              style={{ color: selectedColor }}
                            >
                              {currencyNumber}
                            </span>
                          </div>
                          <span className="text-[11.5px] font-medium tabular-nums mt-1 text-[#8A929E]">
                            {selectedPercentage}% do total
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="w-full flex items-center justify-center h-[72px] text-xs font-black uppercase tracking-widest text-gray-400/60 animate-pulse">
                        Toque em uma fatia para detalhes
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Barras de Subcategorias */}
          <div className={cn(
            "relative overflow-hidden px-4 rounded-[24px] border border-blue-100 card-fatura shadow-[0_4px_12px_rgba(0,0,0,0.03)]",
            isMobile ? "pt-3 pb-5 px-3" : "pt-4 pb-6 px-6"
          )} style={{ background: "linear-gradient(180deg, #FFFFFF 0%, #FAFBFC 100%)" }}>
            {/* Overlay sutil para clarear o azul sem escondê-lo */}
            <div className="absolute inset-0 bg-white/40 pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center gap-2 mt-1">
                  <div className="h-8 w-2 bg-indigo-500 rounded-full shadow-[0_0_12px_rgba(99,102,241,0.3)]" />
                  <h3 className="text-lg font-bold text-[#1E6BCE] tracking-tight">Despesas por Subcategoria</h3>
                </div>

                {isMobile && (
                  <div className="flex flex-col items-center gap-2">
                    {renderPeriodToggle()}

                    {renderPeriodNavigator("mt-1")}
                  </div>
                )}
              </div>

              {subcategoryChartData.length === 0 ? (
                <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
                  <DynamicIcon name="BarChart2" className="h-12 w-12 mb-2 opacity-20" />
                  <p className="text-sm font-medium">Nenhuma subcategoria para este período</p>
                </div>
              ) : (
                <div
                  className="w-full relative bar-chart-container"
                  style={{
                    height: isMobile
                      ? Math.max(200, subcategoryChartData.length * 35)
                      : Math.max(350, subcategoryChartData.length * 40)
                  }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={subcategoryChartData}
                      layout="vertical"
                      margin={{ left: isMobile ? 0 : 30, right: 45, top: 0, bottom: 0 }}
                      barGap={2}
                      {...({ activeTooltipIndex: activeBarIndex ?? undefined } as any)}
                    >
                      <defs>
                        <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="rgba(255,255,255,0.3)" />
                          <stop offset="50%" stopColor="rgba(255,255,255,0)" />
                          <stop offset="100%" stopColor="rgba(0,0,0,0.1)" />
                        </linearGradient>
                        <filter id="barShadow" x="-2%" y="-2%" width="120%" height="120%">
                          <feGaussianBlur in="SourceAlpha" stdDeviation="1.5" result="blur" />
                          <feOffset in="blur" dx="1" dy="1" result="offsetBlur" />
                          <feComposite in="SourceGraphic" in2="offsetBlur" operator="over" />
                        </filter>
                      </defs>
                      <XAxis type="number" hide />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={isMobile ? 165 : 180}
                        axisLine={false}
                        tickLine={false}
                        tick={({ x, y, payload, index }) => {
                          const item = subcategoryChartData[index];
                          const isActive = index === activeBarIndex;
                          return (
                            <g
                              transform={`translate(${x},${y})`}
                              className="cursor-pointer"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                handleBarSelect(index, e);
                              }}
                            >
                              {/* Transparent clickable area for the entire row */}
                              <rect
                                x={isMobile ? -165 : -140}
                                y={-20}
                                width={1000}
                                height={40}
                                fill="transparent"
                              />
                              {/* Background highlight for the entire row */}
                              {isActive && (
                                <rect
                                  x={isMobile ? -165 : -140}
                                  y={-20}
                                  width={1000}
                                  height={40}
                                  fill="#3b82f6"
                                  fillOpacity={0.15}
                                  rx={12}
                                  className="animate-in fade-in duration-300"
                                />
                              )}
                              {/* Tiny color indicator on the left if active */}
                              {isActive && (
                                <rect
                                  x={isMobile ? -165 : -140}
                                  y={-10}
                                  width={4}
                                  height={20}
                                  fill={item?.color}
                                  rx={2}
                                />
                              )}
                              <foreignObject
                                x={isMobile ? -165 : -180}
                                y={-20}
                                width={isMobile ? 162 : 175}
                                height={40}
                              >
                                <div className="w-full flex flex-col items-end justify-center pr-0.5 select-none pointer-events-none" style={{ height: '40px' }}>
                                  <div className="flex flex-row items-center justify-end gap-[8px] w-full">
                                    <div className={cn(
                                      "text-right text-[12px] md:text-[13px] font-semibold leading-[1.1] overflow-hidden break-words whitespace-normal",
                                      isActive ? "text-indigo-600" : "text-gray-700"
                                    )} style={{ maxHeight: '2.2em' }}>
                                      {String(payload.value).toLowerCase().replace(/(?:^|\s)\S/g, l => l.toUpperCase())}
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
                      >
                        {subcategoryChartData.map((entry, index) => {
                          const isActive = index === activeBarIndex;
                          return (
                            <Cell
                              key={`cell-${index}`}
                              fill={entry.color}
                              className={cn(
                                "cursor-pointer transition-all duration-300",
                                isActive ? "opacity-100" : (activeBarIndex !== null ? "opacity-30" : "opacity-100")
                              )}
                              style={{
                                filter: isActive ? 'drop-shadow(0px 4px 8px rgba(0,0,0,0.2))' : 'none'
                              }}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                handleBarSelect(index, e);
                              }}
                            />
                          );
                        })}
                        <LabelList
                          dataKey="value"
                          position="right"
                          content={(props: any) => {
                            const { x, y, width, value, index } = props;
                            const isActive = index === activeBarIndex;
                            const percentage = totalMonthlyExpense > 0
                              ? `${((value / totalMonthlyExpense) * 100).toFixed(1)}%`
                              : "0%";
                            return (
                              <text
                                x={x + width + 10}
                                y={y + (isMobile ? 14 : 18)}
                                fill={isActive ? "#4f46e5" : "#334155"}
                                fontSize={isMobile ? 11 : 12}
                                fontWeight="900"
                                className={cn(
                                  "font-roboto cursor-pointer select-none transition-all duration-300"
                                )}
                                style={{
                                  pointerEvents: 'auto',
                                  textShadow: isActive ? '0px 0px 8px rgba(79, 70, 229, 0.4)' : 'none'
                                }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  handleBarSelect(index, e);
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
                  {activeBarIndex !== null && subcategoryChartData[activeBarIndex] && (
                    <div
                      className="absolute pointer-events-none z-50 animate-in zoom-in-95 duration-200"
                      style={{
                        top: tooltipY,
                        left: isMobile ? '50%' : '70%',
                        transform: 'translate(-50%, -100%) translateY(-20px)',
                      }}
                    >
                      {(() => {
                        const item = subcategoryChartData[activeBarIndex];
                        return null;
                      })()}
                      <div className="bg-white/95 backdrop-blur-md p-4 shadow-[0_12px_48px_rgba(0,0,0,0.18)] border border-white/60 rounded-2xl" style={{ WebkitBackdropFilter: 'blur(10px)' }}>
                        <div className="flex items-center gap-3 mb-2">
                          <div className="flex items-center justify-center shrink-0 drop-shadow-sm">
                            {subcategoryChartData[activeBarIndex].icone ? (
                              <DynamicIcon 
                                name={subcategoryChartData[activeBarIndex].icone as string} 
                                className="w-8 h-8 rounded-md object-contain" 
                              />
                            ) : (
                              <span className="text-2xl drop-shadow-sm">📁</span>
                            )}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[10px] font-black uppercase text-gray-400 tracking-wider">Subcategoria</span>
                            <span className="font-bold text-gray-800 leading-tight">{subcategoryChartData[activeBarIndex].name}</span>
                          </div>
                        </div>
                        <div className="flex items-baseline gap-2 pt-1 border-t border-gray-100">
                          <span className="text-lg font-black text-indigo-600 tracking-tighter">
                            {formatCurrency(subcategoryChartData[activeBarIndex].value)}
                          </span>
                          <span className="text-xs font-bold text-gray-400">
                            ({((subcategoryChartData[activeBarIndex].value / totalMonthlyExpense) * 100).toFixed(1)}%)
                          </span>
                        </div>
                      </div>
                      {/* Tooltip Arrow */}
                      <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[8px] border-t-white/95 mx-auto -mt-[1px] drop-shadow-sm" />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};

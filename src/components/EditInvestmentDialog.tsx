import React, { useMemo, useState } from "react";
import { DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Investment, AppCategory, InvestmentConsolidatedMetrics } from "@/types/finance";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import DynamicIcon from "./DynamicIcon";
import {
  cn,
  formatCurrency,
  calcularRendimentoComCDI,
  getTipoTributacao,
  IndexadorHistorico,
  formatVencimentoDate,
  calcularIPCA12M,
  calcularRentabilidadeIPCAPlus,
} from "@/lib/utils";
import { ContributionsHistoryDialog } from "./investments/ContributionsHistoryDialog";

interface EditInvestmentDialogProps {
  investmentToEdit: Investment;
  consolidated?: InvestmentConsolidatedMetrics;
  onUpdateSuccess?: () => void;
  onCancelEdit: () => void;
  user?: User | null;
  investmentTypes: { value: string; label: string; icon?: string }[];
  isMobile: boolean;
  allSubcategories: AppCategory[];
  incomeInvestmentSubcategories?: AppCategory[];
  indexadorMapCDI: Map<string, number>;
  indexadorMapIPCA: Map<string, number>;
  onRescueClick?: () => void;
  onNewContributionClick?: () => void;
}

export const EditInvestmentDialog: React.FC<EditInvestmentDialogProps> = ({
  investmentToEdit,
  consolidated,
  onCancelEdit,
  investmentTypes,
  isMobile,
  allSubcategories,
  indexadorMapCDI,
  indexadorMapIPCA,
  onRescueClick,
  onNewContributionClick,
}) => {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const { data: indexadores = [] } = useQuery({
    queryKey: ["indexadores"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("indexadores")
        .select("tipo, taxa_anual, data_inicio, taxa_diaria, taxa_mensal");
      if (error) throw error;
      return data as IndexadorHistorico[];
    },
  });

  const cdi = useMemo(() => {
    const cdis = indexadores.filter((i) => i.tipo === "CDI");
    if (cdis.length === 0) return 11.15;
    return [...cdis].sort((a, b) => b.data_inicio.localeCompare(a.data_inicio))[0].taxa_anual;
  }, [indexadores]);

  const ipca12M = useMemo(() => {
    return calcularIPCA12M(indexadores);
  }, [indexadores]);

  const taxaEstimada = useMemo(() => {
    if (investmentToEdit.tipo_rentabilidade === "fixo") return investmentToEdit.taxa_fixa || 0;
    if (investmentToEdit.indexador === "CDI") {
      return (cdi * (investmentToEdit.percentual_indexador || 100)) / 100;
    }
    return calcularRentabilidadeIPCAPlus(ipca12M, investmentToEdit.percentual_indexador || 0);
  }, [investmentToEdit, cdi, ipca12M]);

  // Fallback se não for fornecido o objeto consolidado
  const fallbackMetrics = useMemo(() => {
    let idxMap: Map<string, number> | undefined;
    if (investmentToEdit.tipo_rentabilidade === "indexado") {
      if (investmentToEdit.indexador === "CDI") idxMap = indexadorMapCDI;
      else if (investmentToEdit.indexador === "IPCA") idxMap = indexadorMapIPCA;
    }

    const tipoTributacao = getTipoTributacao({ nome: investmentToEdit.nome }, allSubcategories);

    const {
      valorAtual: valorLiquido,
      rendimentoBrutoAcumulado: rendimentoBruto,
      irProvisionado: valorIR,
      aliquotaAplicada,
    } = calcularRendimentoComCDI({
      valorInicial: investmentToEdit.valor || 0,
      dataInicio: investmentToEdit.data,
      dataFim: investmentToEdit.data_resgate || null,
      dataVencimento: investmentToEdit.data_vencimento || null,
      indexadorMap: idxMap || new Map<string, number>(),
      indexador: investmentToEdit.indexador ?? "CDI",
      percentualIndexador:
        investmentToEdit.tipo_rentabilidade === "indexado"
          ? investmentToEdit.percentual_indexador || 100
          : 100,
      taxaFixaAnual:
        investmentToEdit.tipo_rentabilidade === "fixo" ? investmentToEdit.taxa_fixa || 0 : null,
      tipoTributacao,
    });

    const rendimentoLiquido = valorLiquido - (investmentToEdit.valor || 0);

    return {
      tipoTributacao,
      aliquota: aliquotaAplicada,
      rendimentoBruto,
      rendimentoLiquido,
      valorTotalLiquido: valorLiquido,
      imposto: valorIR,
      taxaLiquida: taxaEstimada * (1 - aliquotaAplicada / 100),
      valorAplicado: investmentToEdit.valor || 0,
      dataAplicacao: investmentToEdit.data,
    };
  }, [investmentToEdit, taxaEstimada, allSubcategories, indexadorMapCDI, indexadorMapIPCA]);

  // Valores consolidados (preferência pelo consolidated fornecido pela nova arquitetura)
  const valorAplicadoExibido = consolidated
    ? consolidated.valorAplicadoTotal
    : fallbackMetrics.valorAplicado;

  const dataAplicacaoExibida = consolidated
    ? consolidated.dataPrimeiroAporte
    : fallbackMetrics.dataAplicacao;

  const taxaLiquidaExibida = consolidated
    ? consolidated.rentabilidadeLiquidaAnual
    : fallbackMetrics.taxaLiquida;

  const impostoExibido = consolidated
    ? consolidated.irProvisionadoTotal
    : fallbackMetrics.imposto;

  const rendimentoLiquidoExibido = consolidated
    ? consolidated.rendimentoLiquidoTotal
    : fallbackMetrics.rendimentoLiquido;

  const valorTotalLiquidoExibido = consolidated
    ? consolidated.saldoLiquidoTotal
    : fallbackMetrics.valorTotalLiquido;

  const tipoTributacao = getTipoTributacao({ nome: investmentToEdit.nome }, allSubcategories);
  const totalAportes = consolidated ? consolidated.totalAportes : 1;
  const categoryDisplayName =
    allSubcategories.find((c) => c.id === investmentToEdit.nome)?.nome || investmentToEdit.nome;

  const summaryContainerStyle: React.CSSProperties = {
    background: "linear-gradient(180deg, #FFFFFF 0%, #F7FAFF 100%)",
    border: "1px solid #C7DFFF",
    boxShadow:
      "0 2px 6px -2px rgba(23, 104, 181, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
  };

  return (
    <div
      className={cn("space-y-3.5 antialiased", isMobile && "w-full mx-auto")}
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
    >
      {/* Cabeçalho: Ícone original sem badge + Bloco de identificação (Nome + Categoria) */}
      <div className="flex items-center gap-3 w-full !mt-0 pr-9">
        <div className="flex items-center justify-center shrink-0 h-[36px] w-[36px]">
          <DynamicIcon
            name={allSubcategories.find((c) => c.id === investmentToEdit.nome)?.icone || "MoreHorizontal"}
            className="h-8 w-8 text-[28px] leading-none text-[#287ED1]"
          />
        </div>

        {/* Bloco de identificação: Nome na 1ª linha + Categoria compacta na 2ª linha */}
        <div className="flex flex-col justify-center flex-1 min-w-0">
          <h2 className="text-[17px] sm:text-[18px] font-bold text-[#1E335A] tracking-[-0.015em] leading-tight line-clamp-2 break-words text-left">
            {categoryDisplayName}
          </h2>
          <span className="text-[11px] sm:text-[11.5px] font-semibold text-[#8995A5] uppercase tracking-[0.07em] leading-none mt-[3px]">
            {investmentTypes.find((t) => t.value === investmentToEdit.tipo)?.label || investmentToEdit.tipo}
          </span>
        </div>
      </div>

      {/* Divisória horizontal temática abaixo do cabeçalho */}
      <div
        className="h-px w-full"
        style={{
          backgroundColor: "rgba(199, 223, 255, 0.78)",
          boxShadow: "0 1px 0 rgba(255, 255, 255, 0.85)",
        }}
      />

      <DialogDescription className="sr-only">Resumo e detalhes do investimento.</DialogDescription>

      {/* Contêiner único envolvendo dados do investimento e resultados financeiros */}
      <div className="rounded-[14px] px-4 py-3.5 flex flex-col" style={summaryContainerStyle}>
        {/* Dados do investimento */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <DynamicIcon name="DollarSign" className="h-[16px] w-[16px] text-[#7A8EA8] shrink-0" />
              <span className="text-[13px] font-medium text-[#64748B] truncate">Valor Aplicado Total</span>
            </div>
            <span className="text-[13.5px] font-semibold text-[#1E335A] tabular-nums text-right shrink-0">
              {formatCurrency(valorAplicadoExibido)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <DynamicIcon name="TrendingUp" className="h-[16px] w-[16px] text-[#7A8EA8] shrink-0" />
              <span className="text-[13px] font-medium text-[#64748B] truncate">Rentabilidade</span>
            </div>
            <span className="text-[13.5px] font-semibold text-[#1E335A] text-right shrink-0">
              {investmentToEdit.tipo_rentabilidade === "fixo" ? "Fixa" : "Indexada"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <DynamicIcon name="BarChart3" className="h-[16px] w-[16px] text-[#7A8EA8] shrink-0" />
              <span className="text-[13px] font-medium text-[#64748B] truncate">Indexador</span>
            </div>
            <span className="text-[13.5px] font-semibold text-[#1E335A] tabular-nums text-right shrink-0">
              {investmentToEdit.tipo_rentabilidade === "fixo"
                ? `${Number(investmentToEdit.taxa_fixa || 0).toFixed(2)}% a.a.`
                : investmentToEdit.percentual_indexador
                ? investmentToEdit.indexador === "IPCA"
                  ? `${investmentToEdit.indexador} + ${investmentToEdit.percentual_indexador}%`
                  : `${investmentToEdit.percentual_indexador}% ${investmentToEdit.indexador}`
                : investmentToEdit.indexador || ""}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <DynamicIcon name="Calendar" className="h-[16px] w-[16px] text-[#7A8EA8] shrink-0" />
              <span className="text-[13px] font-medium text-[#64748B] truncate">Data da 1ª Aplicação</span>
            </div>
            <span className="text-[13.5px] font-semibold text-[#1E335A] tabular-nums text-right shrink-0">
              {dataAplicacaoExibida
                ? format(parseISO(dataAplicacaoExibida.split("T")[0]), "dd/MM/yyyy", {
                    locale: ptBR,
                  })
                : ""}
            </span>
          </div>

          {/* Data de Vencimento: Exibida APENAS quando preenchida */}
          {investmentToEdit.data_vencimento && (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <DynamicIcon name="Calendar" className="h-[16px] w-[16px] text-[#7A8EA8] shrink-0" />
                <span className="text-[13px] font-medium text-[#64748B] truncate">Data de Vencimento</span>
              </div>
              <span className="text-[13.5px] font-semibold text-[#1E335A] tabular-nums text-right shrink-0">
                {formatVencimentoDate(investmentToEdit.data_vencimento)}
              </span>
            </div>
          )}
        </div>

        {/* Única divisória horizontal interna separando dados cadastrais dos resultados financeiros */}
        <div
          className="h-px w-full my-3.5"
          style={{
            backgroundColor: "rgba(199, 223, 255, 0.72)",
          }}
        />

        {/* Resultados financeiros */}
        <div className="flex flex-col gap-2.5 select-none">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-[#64748B] truncate">Rentabilidade líquida</span>
            <span className="text-[#199D70] text-[13.5px] sm:text-[14px] font-semibold tabular-nums leading-tight text-right shrink-0">
              {taxaLiquidaExibida.toFixed(2)}% a.a.
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-[#64748B] truncate">Imposto de renda total</span>
            {tipoTributacao === "isento" ? (
              <span className="text-[#199D70] text-[13.5px] sm:text-[14px] font-semibold uppercase tracking-wider text-right shrink-0">
                Isento
              </span>
            ) : (
              <span className="text-[#D65B68] text-[13.5px] sm:text-[14px] font-semibold tabular-nums text-right shrink-0">
                -{formatCurrency(impostoExibido)}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-[#64748B] truncate">Rendimento líquido total</span>
            <span className="text-[#199D70] text-[13.5px] sm:text-[14px] font-semibold tabular-nums leading-none text-right shrink-0">
              + {formatCurrency(rendimentoLiquidoExibido)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-0.5">
            <span className="text-[13.5px] sm:text-[14px] font-semibold text-[#334E68] truncate">
              Saldo líquido total
            </span>
            <span className="text-[#1768B5] text-[15px] sm:text-[16px] font-semibold tabular-nums tracking-[-0.015em] leading-none text-right shrink-0">
              {formatCurrency(valorTotalLiquidoExibido)}
            </span>
          </div>
        </div>
      </div>

      {/* Controles de Ação do Modal */}
      {((investmentToEdit.origem_investimento === "saldo_atual" &&
        investmentToEdit.status !== "resgatado" &&
        onRescueClick) ||
        consolidated) && (
        <div className="flex flex-row items-center w-full pt-1 gap-2.5">
          {investmentToEdit.origem_investimento === "saldo_atual" &&
            investmentToEdit.status !== "resgatado" &&
            onRescueClick && (
              <Button
                type="button"
                onClick={onRescueClick}
                className="flex-1 rounded-[12px] font-semibold !text-[#A94F24] hover:brightness-[0.98] border border-[#F4D2B5] transition-all active:scale-[0.98] text-[14.5px] sm:text-[15px] h-11 flex items-center justify-center gap-1.5 px-3"
                style={{
                  background: "linear-gradient(180deg, #FFF5EC 0%, #FFEADB 100%)",
                  boxShadow:
                    "0 2px 5px -1px rgba(169, 79, 36, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
                }}
              >
                <DynamicIcon name="Wallet" className="h-[16px] w-[16px] text-[#A94F24] shrink-0" strokeWidth={2.2} />
                <span className="truncate">Resgatar</span>
              </Button>
            )}
          {consolidated && (
            <Button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              className="flex-1 rounded-[12px] font-semibold !text-white transition-all active:scale-[0.98] hover:brightness-[1.04] text-[14.5px] sm:text-[15px] h-11 flex items-center justify-center px-3"
              style={{
                background: "linear-gradient(180deg, #287ED1 0%, #1768B5 100%)",
                border: "1px solid rgba(23, 104, 181, 0.25)",
                boxShadow:
                  "0 2px 6px -1px rgba(23, 104, 181, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.26)",
              }}
              title="Ver histórico de aportes"
            >
              <span className="truncate">Aportes</span>
            </Button>
          )}
        </div>
      )}

      {/* Modal de Histórico de Aportes */}
      {consolidated && (
        <ContributionsHistoryDialog
          isOpen={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          investment={investmentToEdit}
          consolidated={consolidated}
          categoryName={categoryDisplayName}
          categoryIcon={allSubcategories.find((c) => c.id === investmentToEdit.nome)?.icone || "TrendingUp"}
          isMobile={isMobile}
        />
      )}
    </div>
  );
};

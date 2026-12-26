import React, { useState, useMemo, useEffect } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import CurrencyBR from "@/components/ui/currency-br";
import DynamicIcon from "@/components/DynamicIcon";
import { Info } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import {
  Investment,
  InvestmentConsolidatedMetrics,
} from "@/types/finance";
import { simularResgateFIFO, roundCurrency } from "@/lib/investmentsFifo";
import { formatCurrency, cn } from "@/lib/utils";

interface RescueInvestmentDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  investment: Investment | null;
  consolidated: InvestmentConsolidatedMetrics | null;
  categoryName?: string;
  isMobile?: boolean;
  onSuccess?: () => void;
}

export const RescueInvestmentDialog: React.FC<RescueInvestmentDialogProps> = ({
  isOpen,
  onOpenChange,
  investment,
  consolidated,
  categoryName,
  isMobile = false,
  onSuccess,
}) => {
  const { user } = useAuth();
  const { showSuccessToast, showErrorToast } = useToast();
  const queryClient = useQueryClient();

  const [tipoResgate, setTipoResgate] = useState<"parcial" | "total">("total");
  const [valorLiquidoDesejado, setValorLiquidoDesejado] = useState<number | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset states on open
  useEffect(() => {
    if (isOpen) {
      setTipoResgate("total");
      setValorLiquidoDesejado(undefined);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  // Simulação FIFO em tempo real — hook SEMPRE chamado (antes de qualquer return condicional)
  const saldoLiquidoDisponivel = consolidated?.saldoLiquidoTotal ?? 0;

  const simulacao = useMemo(() => {
    if (!investment || !consolidated) {
      return { valido: false, erro: "Investimento não disponível", alocacoes: [], valorLiquidoTotal: 0, valorLiquidoSolicitado: 0, valorBrutoTotal: 0, rendimentoBrutoTotal: 0, irTotal: 0, principalTotalConsumido: 0 };
    }
    const valor =
      tipoResgate === "total"
        ? saldoLiquidoDisponivel
        : valorLiquidoDesejado || 0;

    return simularResgateFIFO(consolidated.lotes, tipoResgate, valor);
  }, [investment, consolidated, consolidated?.lotes, tipoResgate, valorLiquidoDesejado, saldoLiquidoDisponivel]);

  const isFormValid =
    simulacao.valido &&
    simulacao.valorLiquidoTotal > 0 &&
    (tipoResgate === "total" || (valorLiquidoDesejado !== undefined && valorLiquidoDesejado > 0));

  if (!investment || !consolidated) return null;

  const displayName = categoryName || investment.nome;

  const handleConfirmRescue = async () => {
    if (!user?.id) {
      showErrorToast("Usuário não autenticado.");
      return;
    }

    if (!simulacao.valido || simulacao.alocacoes.length === 0) {
      showErrorToast(simulacao.erro || "Verifique os valores informados para resgate.");
      return;
    }

    setIsSubmitting(true);
    try {
      // Payload formatado para a RPC PostgreSQL
      const payloadAlocacoes = simulacao.alocacoes.map((aloc) => ({
        aporte_id: aloc.aporte_id,
        principal_consumido: aloc.principal_consumido,
        valor_bruto_resgatado: aloc.valor_bruto_resgatado,
        rendimento_bruto: aloc.rendimento_bruto,
        ir_retido: aloc.ir_retido,
        valor_liquido: aloc.valor_liquido,
        aliquota_ir: aloc.aliquota_ir,
      }));

      const { data, error } = await (supabase.rpc as any)(
        "confirmar_resgate_investimento",
        {
          p_investimento_id: investment.id,
          p_tipo: tipoResgate,
          p_valor_liquido_solicitado: simulacao.valorLiquidoSolicitado,
          p_valor_bruto_total: simulacao.valorBrutoTotal,
          p_rendimento_bruto_total: simulacao.rendimentoBrutoTotal,
          p_ir_total: simulacao.irTotal,
          p_valor_liquido_total: simulacao.valorLiquidoTotal,
          p_alocacoes: payloadAlocacoes,
        }
      );

      if (error) throw error;

      // Invalidação em cadeia de todas as queries relacionadas
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["investments"] }),
        queryClient.invalidateQueries({ queryKey: ["investimentos"] }),
        queryClient.invalidateQueries({ queryKey: ["investments-aportes"] }),
        queryClient.invalidateQueries({ queryKey: ["investments-resgates"] }),
        queryClient.invalidateQueries({ queryKey: ["investments-resgates-aportes"] }),
        queryClient.invalidateQueries({ queryKey: ["globalReceivedIncome"] }),
      ]);

      const msg =
        tipoResgate === "total"
          ? `Investimento resgatado totalmente! ${formatCurrency(simulacao.valorLiquidoTotal)} creditado no Caixa Atual.`
          : `Resgate parcial de ${formatCurrency(simulacao.valorLiquidoTotal)} realizado com sucesso!`;

      showSuccessToast(msg);
      onOpenChange(false);
      onSuccess?.();
    } catch (err: any) {
      console.error("Erro ao confirmar resgate:", err);
      showErrorToast("Erro ao processar resgate", err.message || "Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent
        className={cn(
          isMobile
            ? "dialog-mobile w-[98%] max-w-[98%] !rounded-[22px] !px-4 !py-4 max-h-[90vh] overflow-y-auto"
            : "sm:max-w-[440px] max-h-[90vh] overflow-y-auto !rounded-[22px] !p-5",
          "border-none antialiased focus:outline-none"
        )}
        style={{
          background: "linear-gradient(180deg, #FFFFFF 0%, #F9FBFF 100%)",
          border: "1px solid #E3EAF2",
          boxShadow:
            "inset 0 1px 0 rgba(255,255,255,0.95), 0 12px 32px rgba(15, 23, 42, 0.10)",
          fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        }}
      >
        <AlertDialogHeader className="space-y-2 pb-0">
          <AlertDialogTitle className="flex items-center justify-start gap-2.5 text-[17px] sm:text-[18px] font-semibold text-[#1768B5] tracking-[-0.015em] leading-tight">
            <span
              className="w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0"
              style={{
                background: "linear-gradient(180deg, #EFF6FF 0%, #DCEBFF 100%)",
                border: "1px solid #C7DFFF",
                boxShadow:
                  "0 2px 5px -1px rgba(23, 104, 181, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
              }}
            >
              <DynamicIcon
                name="Wallet"
                className="h-[18px] w-[18px] text-[#1768B5]"
                strokeWidth={2.2}
              />
            </span>
            <span>Resgatar Investimento</span>
          </AlertDialogTitle>
          <AlertDialogDescription className="text-left text-[12.5px] text-[#64748B] font-medium leading-relaxed">
            <span className="text-[#475569] font-semibold">{displayName}</span>
            <span className="mx-1.5 text-[#94A3B8]">•</span>
            <span>Saldo disponível: </span>
            <strong className="font-semibold text-[#1E335A] tabular-nums">
              {formatCurrency(saldoLiquidoDisponivel)}
            </strong>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {/* Divisória horizontal temática abaixo do cabeçalho */}
        <div
          className="h-px w-full my-0.5"
          style={{
            backgroundColor: "rgba(199, 223, 255, 0.78)",
            boxShadow: "0 1px 0 rgba(255, 255, 255, 0.85)",
          }}
        />

        <div className="space-y-3.5 pt-0.5">
          {/* Seletor Tipo de Resgate: Total vs Parcial (mesmo padrão pill Mês/Ano e DIA/MÊS) */}
          <div
            className="grid grid-cols-2 p-[3px] rounded-full border border-[#D4E2F3] bg-[#F1F6FC]/90 gap-1"
            style={{
              boxShadow:
                "inset 0 1.5px 2.5px rgba(30, 58, 110, 0.05), 0 2px 6px -2px rgba(37, 99, 235, 0.10), 0 1px 0 rgba(255, 255, 255, 0.9)",
            }}
          >
            <button
              type="button"
              onClick={() => setTipoResgate("total")}
              className={cn(
                "py-2 px-3 text-[12.5px] sm:text-[13px] rounded-full transition-all duration-200 flex items-center justify-center select-none tracking-[-0.01em]",
                tipoResgate === "total"
                  ? "font-semibold !text-white"
                  : "font-medium bg-transparent text-[#5B6E87] hover:text-[#1E293B] hover:bg-white/60"
              )}
              style={
                tipoResgate === "total"
                  ? {
                      background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)",
                      boxShadow:
                        "0 2px 5px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
                    }
                  : undefined
              }
            >
              Resgate Total
            </button>
            <button
              type="button"
              onClick={() => setTipoResgate("parcial")}
              className={cn(
                "py-2 px-3 text-[12.5px] sm:text-[13px] rounded-full transition-all duration-200 flex items-center justify-center select-none tracking-[-0.01em]",
                tipoResgate === "parcial"
                  ? "font-semibold !text-white"
                  : "font-medium bg-transparent text-[#5B6E87] hover:text-[#1E293B] hover:bg-white/60"
              )}
              style={
                tipoResgate === "parcial"
                  ? {
                      background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)",
                      boxShadow:
                        "0 2px 5px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
                    }
                  : undefined
              }
            >
              Resgate Parcial
            </button>
          </div>

          {/* Campo de Valor no Resgate Parcial */}
          {tipoResgate === "parcial" && (
            <div
              className="space-y-1.5 p-3 rounded-[14px]"
              style={{
                background: "linear-gradient(180deg, #F7FAFF 0%, #EFF6FF 100%)",
                border: "1px solid #C7DFFF",
              }}
            >
              <Label className="text-[12px] font-semibold text-[#334E68] flex items-center justify-between">
                <span>Valor do Resgate</span>
                <span className="text-[10.5px] text-[#1768B5] font-medium">
                  (Após desconto de IR)
                </span>
              </Label>
              <CurrencyBR
                value={valorLiquidoDesejado}
                onChange={(val) => setValorLiquidoDesejado(val)}
                placeholder="R$ 0,00"
                className="w-full h-11 px-3 text-[16px] font-semibold text-[#1E335A] tabular-nums rounded-[11px] border border-[#C7DFFF] bg-white shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-[#287ED1]/30 focus:border-[#287ED1]"
                autoFocus
              />
              <div className="flex justify-between items-center text-[11px] text-[#64748B] pt-0.5">
                <span>Máximo disponível:</span>
                <button
                  type="button"
                  onClick={() => setValorLiquidoDesejado(saldoLiquidoDisponivel)}
                  className="font-semibold text-[#1768B5] hover:underline tabular-nums"
                >
                  {formatCurrency(saldoLiquidoDisponivel)} (Tudo)
                </button>
              </div>
            </div>
          )}

          {/* Alerta de erro de validação (oculta erro de valor zero para não poluir o layout) */}
          {!simulacao.valido &&
            simulacao.erro &&
            simulacao.erro !== "Informe um valor de resgate maior que zero." && (
              <div className="p-2.5 rounded-[12px] bg-red-50/90 border border-red-200/80 text-red-600 text-xs font-medium">
                ⚠️ {simulacao.erro}
              </div>
            )}

          {/* Mensagem explicativa */}
          <div className="flex justify-center px-1 pt-0.5">
            <div className="inline-flex items-center gap-1.5 text-[11.5px] text-[#64748B] font-normal">
              <Info className="h-3.5 w-3.5 text-[#8A929E] shrink-0" aria-hidden="true" />
              <span className="text-left leading-snug">
                {investment.origem_investimento === "saldo_atual"
                  ? "O valor líquido será devolvido diretamente ao Caixa Atual."
                  : "Operação registrada no histórico do investimento."}
              </span>
            </div>
          </div>
        </div>

        {/* Rodapé com botões alinhados e simétricos em Grid 2 colunas */}
        <div className="grid grid-cols-2 gap-2.5 w-full mt-1 pt-1.5 items-stretch">
          <AlertDialogCancel asChild>
            <Button
              type="button"
              disabled={isSubmitting}
              className="w-full !m-0 !mt-0 rounded-[12px] font-semibold !text-[#334E68] border border-[#D4E2F3] hover:brightness-[0.98] transition-all active:scale-[0.98] text-[14.5px] sm:text-[15px] h-11 flex items-center justify-center"
              style={{
                background: "linear-gradient(180deg, #FFFFFF 0%, #F1F6FC 100%)",
                boxShadow:
                  "0 2px 5px -1px rgba(30, 58, 110, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
              }}
            >
              Cancelar
            </Button>
          </AlertDialogCancel>

          <AlertDialogAction asChild>
            <Button
              type="button"
              onClick={handleConfirmRescue}
              disabled={!isFormValid || isSubmitting}
              className={cn(
                "w-full !m-0 !mt-0 rounded-[12px] font-semibold !text-white transition-all active:scale-[0.98] hover:brightness-[1.04] text-[14.5px] sm:text-[15px] h-11 flex items-center justify-center",
                !isFormValid && "opacity-50 cursor-not-allowed pointer-events-none"
              )}
              style={{
                background: "linear-gradient(180deg, #287ED1 0%, #1768B5 100%)",
                border: "1px solid #155A9E",
                boxShadow:
                  "0 2px 6px -1px rgba(23, 104, 181, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.26)",
              }}
            >
              {isSubmitting ? "Processando..." : "Resgatar"}
            </Button>
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
};


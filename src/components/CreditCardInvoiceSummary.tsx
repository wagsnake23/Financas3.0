import React from "react";
import { Card } from "@/components/ui/card";
import { cn, formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Check, CreditCard } from "lucide-react";
import DynamicIcon from "@/components/DynamicIcon";

interface CreditCardInvoiceSummaryProps {
  totalPaid: number;
  totalPending: number;
  totalCardExpenses: number;
  isMobile: boolean;
  formattedDueDate: string | null;
  formattedClosingDate: string | null;
  cardLastDigits: string | null;
  cardIcon?: string | null;
  selectedMonth: Date;
  onPayInvoice: () => void;
  loadingPayInvoice: boolean;
  disablePayInvoiceButton: boolean;
  paymentDate?: string | null;
}

const FormatCurrencyPrefixLight = ({ value }: { value: number }) => {
  const formatted = formatCurrency(value);
  const match = formatted.match(/^(R\$)\s?(.*)$/);
  if (match) {
    return (
      <>
        <span className="text-[11px] font-medium opacity-80 mr-[2px] tracking-normal">{match[1]}</span>
        {match[2]}
      </>
    );
  }
  return <>{formatted}</>;
};

export const CreditCardInvoiceSummary: React.FC<CreditCardInvoiceSummaryProps> = ({
  totalPaid,
  totalCardExpenses,
  totalPending,
  isMobile,
  formattedDueDate,
  cardIcon,
  selectedMonth,
  onPayInvoice,
  loadingPayInvoice,
  disablePayInvoiceButton,
  paymentDate,
}) => {
  const formattedBadgeMonth = format(selectedMonth, "MMM", { locale: ptBR }).toUpperCase().replace(".", "");
  const formattedBadgeYear = format(selectedMonth, "yyyy", { locale: ptBR });

  const isPaid = totalCardExpenses > 0 && totalPending <= 0;
  const displayedInvoiceValue = isPaid ? totalPaid : totalPending;
  const resolvedCardIcon = cardIcon && cardIcon.trim() !== "" ? cardIcon : "💳";

  const getFormattedPaymentDate = () => {
    if (!paymentDate) return format(new Date(), "dd/MM/yyyy");
    const parts = paymentDate.substring(0, 10).split("-");
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return format(new Date(paymentDate), "dd/MM/yyyy");
  };

  if (isMobile) {
    return (
      <div className="w-full animate-fade-in transition-all duration-300 mt-[2px]">
        <Card
          className="relative overflow-hidden w-full flex flex-col justify-center text-white px-3 py-[8px] mb-0.5"
          style={{
            borderRadius: "12px",
            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            background: isPaid
              ? "linear-gradient(135deg, #10B981 0%, #0E9F6E 55%, #059669 100%)"
              : "linear-gradient(135deg, #1659D6 0%, #246BC0 52%, #4791E8 100%)",
            boxShadow: isPaid
              ? "0 4px 12px -4px rgba(16, 185, 129, 0.24), 0 1px 4px rgba(16, 185, 129, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.22)"
              : "0 4px 12px -4px rgba(36, 107, 192, 0.24), 0 1px 4px rgba(36, 107, 192, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
            border: isPaid
              ? "1px solid rgba(255, 255, 255, 0.18)"
              : "1px solid rgba(255, 255, 255, 0.16)",
            minHeight: "auto",
          }}
        >
          <div className="flex flex-col gap-[7px]">
            {/* Indicadores unificados (idênticos em Pendente e Paga) */}
            <div className="flex items-center w-full justify-between px-1">
              <div className="flex flex-col items-center justify-center flex-1 overflow-hidden">
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-white/80 leading-none mb-[3px] whitespace-nowrap">
                  Fatura atual
                </span>
                <div className={cn(
                  "text-[15px] font-bold tracking-tight leading-none whitespace-nowrap tabular-nums",
                  isPaid ? "text-white" : "text-[#F0F7FF]"
                )}>
                  <FormatCurrencyPrefixLight value={displayedInvoiceValue} />
                </div>
              </div>

              <div className="h-5 w-[1px] bg-white/25 shrink-0 mx-0.5" />

              <div className="flex flex-col items-center justify-center flex-1 overflow-hidden">
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-white/80 leading-none mb-[3px] whitespace-nowrap">
                  Vence em
                </span>
                <div className="text-[13px] font-semibold text-white/95 tracking-tight leading-none whitespace-nowrap tabular-nums">
                  {formattedDueDate || "05/07"}
                </div>
              </div>

              <div className="h-5 w-[1px] bg-white/25 shrink-0 mx-0.5" />

              <div className="flex flex-col items-center justify-center flex-1 overflow-hidden">
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-white/80 leading-none mb-[3px] whitespace-nowrap">
                  {formattedBadgeMonth}
                </span>
                <div className="text-[13px] font-semibold text-white/95 tracking-tight leading-none whitespace-nowrap tabular-nums">
                  {formattedBadgeYear}
                </div>
              </div>
            </div>

            {/* Área inferior unificada — mesma altura (32px) nos dois estados */}
            {isPaid ? (
              <div className="flex justify-center w-full">
                <div className="h-[32px] w-[96%] rounded-[10px] bg-white/[0.15] border border-white/20 px-3 flex items-center justify-center gap-1.5">
                  <div className="flex items-center justify-center w-[16px] h-[16px] rounded-full bg-white/25 shrink-0">
                    <Check className="h-2.5 w-2.5 text-white" strokeWidth={3.2} />
                  </div>
                  <span className="font-bold text-[12.5px] tracking-tight text-white leading-none whitespace-nowrap">
                    Fatura paga
                  </span>
                  <span className="text-white/50 text-[10px] leading-none">•</span>
                  <span className="text-[11px] font-medium text-white/85 leading-none whitespace-nowrap tabular-nums">
                    {getFormattedPaymentDate()}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex justify-center w-full">
                <Button
                  className="h-[32px] transition-all flex items-center justify-center px-3 font-bold w-[96%] rounded-[10px] text-[#246BC0] border-none hover:-translate-y-[0.5px] active:translate-y-[0.5px] active:shadow-sm"
                  style={{
                    background: "#FFFFFF",
                    boxShadow: "0 2px 8px rgba(15, 23, 42, 0.12), 0 1px 2px rgba(15, 23, 42, 0.08)",
                  }}
                  onClick={onPayInvoice}
                  disabled={loadingPayInvoice || disablePayInvoiceButton}
                >
                  <div className="flex items-center justify-center gap-2">
                    <span className="inline-flex items-center justify-center w-[17px] h-[17px] shrink-0">
                      <DynamicIcon
                        name={resolvedCardIcon}
                        className="w-[17px] h-[17px] object-contain text-[16px] leading-none"
                      />
                    </span>
                    <span className="font-bold text-[13px] tracking-[-0.01em] leading-none">
                      {loadingPayInvoice ? "Processando..." : "Pagar Fatura"}
                    </span>
                  </div>
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full animate-fade-in transition-all duration-300 mb-4">
      <Card
        className="relative overflow-hidden w-full flex flex-col justify-center text-white px-5 py-3"
        style={{
          borderRadius: "12px",
          fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
          background: isPaid
            ? "linear-gradient(135deg, #10B981 0%, #0E9F6E 55%, #059669 100%)"
            : "linear-gradient(135deg, #1659D6 0%, #246BC0 52%, #4791E8 100%)",
          boxShadow: isPaid
            ? "0 4px 12px -4px rgba(16, 185, 129, 0.24), 0 1px 4px rgba(16, 185, 129, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.22)"
            : "0 4px 12px -4px rgba(36, 107, 192, 0.24), 0 1px 4px rgba(36, 107, 192, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
          border: isPaid
            ? "1px solid rgba(255, 255, 255, 0.18)"
            : "1px solid rgba(255, 255, 255, 0.16)",
          minHeight: "auto",
        }}
      >
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center w-full justify-between px-1">
            {/* Esquerda - Fatura Atual */}
            <div className="flex flex-col items-center justify-center flex-1 overflow-hidden">
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-white/80 leading-none mb-[3px] whitespace-nowrap">
                Fatura atual
              </span>
              <div className={cn(
                "text-[16px] font-bold tracking-tight leading-none whitespace-nowrap tabular-nums",
                isPaid ? "text-white" : "text-[#F0F7FF]"
              )}>
                <FormatCurrencyPrefixLight value={displayedInvoiceValue} />
              </div>
            </div>

            {/* Separador 1 */}
            <div className="h-5 w-[1px] bg-white/25 shrink-0 mx-0.5" />

            {/* Centro - Vencimento */}
            <div className="flex flex-col items-center justify-center flex-1 overflow-hidden">
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-white/80 leading-none mb-[3px] whitespace-nowrap">
                Vence em
              </span>
              <div className="text-[14px] font-semibold text-white/95 tracking-tight leading-none whitespace-nowrap tabular-nums">
                {formattedDueDate || "05/07"}
              </div>
            </div>

            {/* Separador 2 */}
            <div className="h-5 w-[1px] bg-white/25 shrink-0 mx-0.5" />

            {/* Direita - Mês/Ano */}
            <div className="flex flex-col items-center justify-center flex-1 overflow-hidden">
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-white/80 leading-none mb-[3px] whitespace-nowrap">
                {formattedBadgeMonth}
              </span>
              <div className="text-[14px] font-semibold text-white/95 tracking-tight leading-none whitespace-nowrap tabular-nums">
                {formattedBadgeYear}
              </div>
            </div>
          </div>

          {isPaid ? (
            <div className="flex justify-center w-full">
              <div className="h-[34px] w-[95%] rounded-[10px] bg-white/[0.15] border border-white/20 px-4 flex items-center justify-center gap-2">
                <div className="flex items-center justify-center w-[17px] h-[17px] rounded-full bg-white/25 shrink-0">
                  <Check className="h-3 w-3 text-white" strokeWidth={3.2} />
                </div>
                <span className="font-bold text-[13.5px] tracking-tight text-white leading-none whitespace-nowrap">
                  Fatura paga
                </span>
                <span className="text-white/50 text-[10px] leading-none">•</span>
                <span className="text-[12px] font-medium text-white/85 leading-none whitespace-nowrap tabular-nums">
                  Pagamento realizado em {getFormattedPaymentDate()}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex justify-center w-full">
              <Button
                className="h-[34px] transition-all flex items-center justify-center px-4 font-bold w-[95%] rounded-[10px] text-[#246BC0] border-none hover:-translate-y-[0.5px] active:translate-y-[0.5px] active:shadow-sm"
                style={{
                  background: "#FFFFFF",
                  boxShadow: "0 2px 8px rgba(15, 23, 42, 0.12), 0 1px 2px rgba(15, 23, 42, 0.08)",
                }}
                onClick={onPayInvoice}
                disabled={loadingPayInvoice || disablePayInvoiceButton}
              >
                <div className="flex items-center justify-center gap-2">
                  <span className="inline-flex items-center justify-center w-[18px] h-[18px] shrink-0">
                    {resolvedCardIcon !== "💳" ? (
                      <DynamicIcon
                        name={resolvedCardIcon}
                        className="w-[18px] h-[18px] object-contain text-[16px] leading-none"
                      />
                    ) : (
                      <CreditCard className="w-[16px] h-[16px] text-[#246BC0]" strokeWidth={2.3} />
                    )}
                  </span>
                  <span className="font-bold text-[13.5px] tracking-[-0.01em] leading-none">
                    {loadingPayInvoice ? "Processando..." : "Pagar Fatura"}
                  </span>
                </div>
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

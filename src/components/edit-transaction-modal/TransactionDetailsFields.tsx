import React, { useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePickerModal } from "@/components/ui/DatePickerModal";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogClose } from "@/components/ui/dialog";
import { cn, getBorderClass, formatInTimeZone, TARGET_TIMEZONE, isValidUuid } from "@/lib/utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import DynamicIcon from "@/components/DynamicIcon";
import { AppCategory, TransactionType } from "@/types/finance";
import { Database, Tables } from "@/integrations/supabase/types";
import CurrencyBR from "@/components/ui/currency-br";
import { StatusToggleButton } from "@/components/StatusToggleButton";
import { getCardEmoji } from "@/lib/cardEmojis";

type ReceitaStatus = Database['public']['Enums']['receita_status'];

interface TransactionDetailsFieldsProps {
  amount: number | undefined;
  setAmount: (amount: number | undefined) => void;
  date: Date | undefined;
  setDate: (date: Date | undefined) => void;
  category: string;
  setCategory: (category: string) => void;
  description: string;
  setDescription: (description: string) => void;
  isCalendarOpen: boolean;
  setIsCalendarOpen: (open: boolean) => void;
  filteredCategories: AppCategory[];
  isMobile: boolean;
  transactionType: TransactionType;
  UNSELECTED_VALUE: string;
  isPaid: boolean;
  setIsPaid: (paid: boolean) => void;
  installmentNumber?: number;
  totalInstallments?: number;
  validationErrors: Record<string, boolean>;
  setValidationErrors: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  paidAtTimestamp: string | null;
  formaPagamento: "dinheiro" | "pix" | "cartao";
  setFormaPagamento: (value: "dinheiro" | "pix" | "cartao") => void;
  cartaoId: string;
  setCartaoId: (value: string) => void;
  cartoes: Tables<'cartoes'>[];
  refetchCartoes: () => void;
  tipoPagamento?: "avista" | "parcelado" | "fixo";
  isRecurringTransaction?: boolean;
}

export const TransactionDetailsFields: React.FC<TransactionDetailsFieldsProps> = ({
  amount,
  setAmount,
  date,
  setDate,
  category,
  setCategory,
  description,
  setDescription,
  isCalendarOpen,
  setIsCalendarOpen,
  filteredCategories,
  isMobile,
  transactionType,
  UNSELECTED_VALUE,
  isPaid,
  setIsPaid,
  installmentNumber,
  totalInstallments,
  validationErrors,
  setValidationErrors,
  paidAtTimestamp,
  formaPagamento,
  setFormaPagamento,
  cartaoId,
  setCartaoId,
  cartoes,
  refetchCartoes,
  tipoPagamento,
  isRecurringTransaction,
}) => {
  const getBorderColor = (errorKey: string) => {
    return validationErrors[errorKey] ? "border-destructive" : "";
  };

  const isExpenseInstallment = (transactionType === "expense" && totalInstallments && totalInstallments > 1);
  const showInstallmentField = isExpenseInstallment || (transactionType === "expense" && tipoPagamento === "fixo");

  const paymentOptions = useMemo((): { value: string; label: string; icon?: string; title?: string; disabled?: boolean }[] => {
    const baseOptions = [
      { value: UNSELECTED_VALUE, label: "Selecione a forma de pagamento", title: "Selecione a forma de pagamento", disabled: true },
      { value: "dinheiro", label: "💰 Dinheiro", icon: "💰", title: "Dinheiro" },
      { value: "pix", label: "🪙 Pix", icon: "🪙", title: "Pix" },
    ];

    // Carregar dinamicamente os cartões cadastrados sem prefixo "Cartão:" e com ícone (emoji ou marca)
    const cardOptions = cartoes.map(card => {
      const icon = getCardEmoji(card);
      const nameAndDigits = card.ultimos_digitos ? `${card.nome} ${card.ultimos_digitos}` : card.nome;
      return {
        value: card.id,
        icon,
        title: nameAndDigits,
        label: `${icon.startsWith("brand:") ? "" : icon + " "}${nameAndDigits}`.trim(),
      };
    });

    // Compatibilidade histórica: caso o lançamento esteja vinculado a um cartão não presente na lista ativa
    const hasCurrentCardInList = cartoes.some(c => c.id === cartaoId);
    const historicalOptions = (formaPagamento === "cartao" && cartaoId && cartaoId !== UNSELECTED_VALUE && !hasCurrentCardInList)
      ? [{ value: cartaoId, label: "Cartão vinculado", icon: "💳", title: "Cartão vinculado" }]
      : [];

    return [...baseOptions, ...cardOptions, ...historicalOptions];
  }, [cartoes, cartaoId, formaPagamento, UNSELECTED_VALUE]);

  const handleFormaPagamentoChange = (value: string) => {
    if (value === "dinheiro" || value === "pix") {
      setFormaPagamento(value);
      setCartaoId(UNSELECTED_VALUE);
    } else if (value !== UNSELECTED_VALUE) {
      setFormaPagamento("cartao");
      setCartaoId(value);
    }
    setValidationErrors(prev => ({ ...prev, formaPagamento: false, cartaoId: false }));
  };

  // Determine the value for the Select component
  const selectValue = useMemo(() => {
    if (formaPagamento === "cartao") {
      return cartaoId;
    }
    return formaPagamento;
  }, [formaPagamento, cartaoId]);

  return (
    <div className={cn("space-y-3", isMobile && "w-full space-y-1.5")}>
      {/* Subcategoria */}
      <div className={cn("pb-[4px]", isMobile && "space-y-1 !pb-[7px]")}>
        <Label htmlFor="category" className={cn("text-[#526174] font-semibold", isMobile ? "text-[13px] -mb-[2px] block" : "mb-0.5 inline-block")}>Subcategoria</Label>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className={cn("input-3d-premium input-white modal-edit-input !text-[#263548] !h-[40px] box-border", getBorderColor("category"), getBorderClass({ isInvalid: validationErrors.category, isValid: validationErrors.category === false }))}>
            <SelectValue placeholder="Selecione a subcategoria" />
          </SelectTrigger>
          <SelectContent className="rounded-2xl border-none shadow-xl">
            <SelectItem value={UNSELECTED_VALUE} disabled className={cn(isMobile && "text-sm")}>Selecione a subcategoria</SelectItem>
            {filteredCategories.length === 0 ? (
              <SelectItem value={UNSELECTED_VALUE} disabled className={cn(isMobile && "text-sm")}>Nenhuma subcategoria disponível</SelectItem>
            ) : (
              filteredCategories
                .map((cat) => (
                  <SelectItem key={cat.id} value={cat.id} className={cn(isMobile && "text-sm")}>
                    <span className="flex items-center gap-2">
                      <span className="shrink-0"><DynamicIcon name={cat.icone} className="w-5 h-5" /></span>
                      <span>{cat.nome}</span>
                    </span>
                  </SelectItem>
                ))
            )}
          </SelectContent>
        </Select>
      </div>

      {/* Valor e Parcela (lado a lado) */}
      <div className={cn("grid gap-4 pb-[4px]", isMobile ? "grid-cols-2 gap-2 !pb-[7px]" : "grid-cols-2")}>
        {/* Valor */}
        <div className={cn(isMobile && "space-y-1")}>
          <Label htmlFor="amount" className={cn("text-[#526174] font-semibold", isMobile ? "text-[13px] -mb-[2px] block" : "mb-0.5 inline-block")}>Valor (R$)</Label>
          <CurrencyBR
            value={amount}
            onChange={(v) => {
              setAmount(v);
              setValidationErrors(prev => ({ ...prev, amount: false }));
            }}
            className={cn("input-3d-premium input-white modal-edit-input !text-[#263548] !h-[40px] box-border", getBorderColor("amount"), getBorderClass({ isInvalid: validationErrors.amount, isValid: validationErrors.amount === false }))}
          />
        </div>

        {/* Campo Informativo para Despesas (Sempre visível) */}
        {transactionType === "expense" && (
          <div className={cn(isMobile && "space-y-1")}>
            <Label className={cn("text-[#526174] font-semibold", isMobile ? "text-[13px] -mb-[2px] block" : "mb-0.5 inline-block")}>
              {showInstallmentField ? (tipoPagamento === 'fixo' ? "Recorrência" : "Parcela") : "Tipo"}
            </Label>
            <Input
              value={showInstallmentField ? (tipoPagamento === 'fixo' ? "Recorrente" : `${String(installmentNumber || 0).padStart(2, '0')} de ${String(totalInstallments || 0).padStart(2, '0')}`) : "À vista"}
              readOnly
              disabled
              className={cn("input-3d-premium modal-info-input !h-[40px] box-border")}
            />
          </div>
        )}

        {/* Tipo (para Receitas) */}
        {transactionType === "income" && (
          <div className={cn(isMobile && "space-y-1")}>
            <Label className={cn("text-[#526174] font-semibold", isMobile ? "text-[13px] -mb-[2px] block" : "mb-0.5 inline-block")}>Tipo</Label>
            <Input
              value={isRecurringTransaction ? "Recorrente" : "Avulsa"}
              readOnly
              disabled
              className={cn("input-3d-premium modal-info-input !h-[40px] box-border")}
            />
          </div>
        )}
      </div>

      {/* Forma de Pagamento */}
      {transactionType === "expense" && (
        <div className={cn("pb-[4px]", isMobile && "space-y-1 !pb-[7px]")}>
          <Label className={cn("text-[#526174] font-semibold", isMobile ? "text-[13px] -mb-[2px] block" : "mb-0.5 inline-block")}>Forma de Pagamento</Label>
          <Select
            value={selectValue}
            onValueChange={handleFormaPagamentoChange}
          >
            <SelectTrigger className={cn("input-3d-premium input-white modal-edit-input !text-[#263548] !h-[40px] box-border", getBorderColor("formaPagamento"), getBorderColor("cartaoId"), getBorderClass({ isInvalid: validationErrors.formaPagamento || validationErrors.cartaoId, isValid: validationErrors.formaPagamento === false && validationErrors.cartaoId === false }))}>
              <SelectValue placeholder="Selecione a forma de pagamento" />
            </SelectTrigger>
            <SelectContent className="rounded-2xl border-none shadow-xl">
              {paymentOptions.map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={cn(isMobile && "text-sm")}
                >
                  {option.icon ? (
                    <span className="flex items-center gap-2">
                      <span className="shrink-0 flex items-center justify-center w-5 h-5">
                        <DynamicIcon name={option.icon} className="w-4 h-4 object-contain" />
                      </span>
                      <span>{option.title || option.label}</span>
                    </span>
                  ) : (
                    <span>{option.label}</span>
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Data (abaixo de Valor e Parcela) */}
      <div className={cn("relative pb-[4px]", isMobile && "space-y-1 !pb-[7px]")}>
        <Label htmlFor="date" className={cn("text-[#526174] font-semibold", isMobile ? "text-[13px] -mb-[2px] block" : "mb-0.5 inline-block")}>Data</Label>

        <div className="relative w-full">
          <Button
            type="button"
            variant={"outline"}
            onClick={() => setIsCalendarOpen(!isCalendarOpen)}
            className={cn(
              "w-full justify-start pl-3 text-left font-medium input-3d-premium input-white modal-edit-input !text-[#263548] !h-[40px] box-border",
              !date && "text-muted-foreground",
              getBorderColor("date"),
              getBorderClass({ isInvalid: validationErrors.date, isValid: validationErrors.date === false })
            )}
          >
            <DynamicIcon name="📅" className={cn("mr-2 h-4 w-4 text-primary", isMobile && "h-3.5 w-3.5")} /> {/* Ícone de emoji colorido */}
            {date ? format(date, "PPP", { locale: ptBR }) : <span>Selecione uma data</span>}
          </Button>

      <DatePickerModal 
        isOpen={isCalendarOpen}
        setIsOpen={setIsCalendarOpen}
        date={date}
        onSelect={setDate}
      />
        </div>
      </div>

      {/* Campo de Descrição re-adicionado e verificado para editabilidade e exibição */}
      <div className={cn(isMobile && "space-y-1")}>
        <Label htmlFor="description" className={cn("text-[#526174] font-semibold", isMobile ? "text-[13px] -mb-[2px] block" : "mb-0.5 inline-block")}>Descrição</Label>
        <div className="relative w-full">
          <Textarea
            id="description"
            value={description}
            onChange={(e) => {
              let val = e.target.value;
              if (val.length > 100) val = val.slice(0, 100);
              if (val.length > 0) {
                val = val.charAt(0).toUpperCase() + val.slice(1);
              }
              setDescription(val);
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData('text');
              if (description.length + text.length > 100) {
                e.preventDefault();
                const remaining = 100 - description.length;
                const newText = text.slice(0, remaining);
                setDescription(description + newText);
              }
            }}
            placeholder="Adicione uma descrição..."
            rows={2}
            maxLength={100}
            className={cn(
              "resize-y input-3d-premium input-white modal-edit-input !text-[#263548] !px-3 !py-2 !pb-6",
              isMobile && "!min-h-[65px] h-[65px] !py-1.5 !pb-5",
              getBorderColor("description")
            )}
            disabled={false}
          />
          <div className={cn("absolute right-2.5 text-[11px] font-medium text-[#8995A5] pointer-events-none", isMobile ? "bottom-1.5" : "bottom-2")}>
            {description.length}/100
          </div>
        </div>
      </div>

    </div>
  );
};

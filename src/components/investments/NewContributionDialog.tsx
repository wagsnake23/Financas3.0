import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import CurrencyBR from "@/components/ui/currency-br";
import { DatePickerModal } from "@/components/ui/DatePickerModal";
import DynamicIcon from "@/components/DynamicIcon";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Investment } from "@/types/finance";
import { formatInTimeZone, TARGET_TIMEZONE, cn } from "@/lib/utils";
import { ptBR } from "date-fns/locale";

interface NewContributionDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  investment: Investment | null;
  categoryName?: string;
  categoryIcon?: string;
  isMobile?: boolean;
  onSuccess?: () => void;
}

export const NewContributionDialog: React.FC<NewContributionDialogProps> = ({
  isOpen,
  onOpenChange,
  investment,
  categoryName,
  categoryIcon,
  isMobile = false,
  onSuccess,
}) => {
  const { user } = useAuth();
  const { showSuccessToast, showErrorToast } = useToast();
  const queryClient = useQueryClient();

  const [amount, setAmount] = useState<number | undefined>(undefined);
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ amount?: boolean; date?: boolean }>({});

  // Reset form when dialog opens
  useEffect(() => {
    if (isOpen) {
      setAmount(undefined);
      setDate(new Date());
      setErrors({});
      setIsSubmitting(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!investment) return;
    if (!user?.id) {
      showErrorToast("Usuário não autenticado.");
      return;
    }

    if (investment.status === "resgatado") {
      showErrorToast("Não é possível realizar aportes em investimentos já resgatados.");
      return;
    }

    const newErrors: { amount?: boolean; date?: boolean } = {};
    if (!amount || amount <= 0) {
      newErrors.amount = true;
    }
    if (!date) {
      newErrors.date = true;
    }

    // Validação de datas: não anterior à data inicial do investimento
    if (date && investment.data) {
      const dateFormatted = formatInTimeZone(date, TARGET_TIMEZONE, "yyyy-MM-dd");
      const invInitialDate = investment.data.split("T")[0];
      if (dateFormatted < invInitialDate) {
        showErrorToast(
          `A data do aporte não pode ser anterior à data inicial do investimento (${invInitialDate.split("-").reverse().join("/")}).`
        );
        newErrors.date = true;
      }
    }

    // Validação de vencimento: não posterior ao vencimento
    if (date && investment.data_vencimento) {
      const dateFormatted = formatInTimeZone(date, TARGET_TIMEZONE, "yyyy-MM-dd");
      const invDueDate = investment.data_vencimento.split("T")[0];
      if (dateFormatted > invDueDate) {
        showErrorToast(
          `A data do aporte não pode ser posterior ao vencimento (${invDueDate.split("-").reverse().join("/")}).`
        );
        newErrors.date = true;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      showErrorToast("Preencha todos os campos corretamente.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formattedDate = formatInTimeZone(date!, TARGET_TIMEZONE, "yyyy-MM-dd");

      const { error } = await supabase.from("investimentos_aportes").insert({
        investimento_id: investment.id,
        user_id: user.id,
        valor_original: amount!,
        data_aporte: formattedDate,
      });

      if (error) throw error;

      // Invalidar consultas TanStack
      await queryClient.invalidateQueries({ queryKey: ["investments", user.id] });
      await queryClient.invalidateQueries({ queryKey: ["investments-aportes", user.id] });

      showSuccessToast("Novo aporte registrado com sucesso!");
      onOpenChange(false);
      onSuccess?.();
    } catch (err: any) {
      console.error("Erro ao registrar aporte:", err);
      showErrorToast("Erro ao registrar aporte", err.message || "Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayName = categoryName || investment?.nome || "";

  if (!investment) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          isMobile
            ? "dialog-mobile w-[96%] max-w-[96%] !rounded-[22px] !px-5 !pb-5 !pt-5"
            : "sm:max-w-[420px] !rounded-[22px] !p-6",
          "shadow-none border-none bg-[#FFFFFF] new-contribution-modal"
        )}
        style={{
          backgroundColor: "#FFFFFF",
          border: "1px solid #E3EAF2",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.10)",
        }}
      >
        <DialogHeader className="flex flex-row items-center justify-start gap-3 pb-3 border-b border-[#E3EAF2] pr-9 space-y-0">
          <div className="flex items-center justify-center shrink-0 h-[36px] w-[36px]">
            <DynamicIcon
              name={categoryIcon || "TrendingUp"}
              className="text-[#287ED1] leading-none h-8 w-8 text-[28px]"
            />
          </div>
          <div className="flex flex-col text-left min-w-0">
            <DialogTitle className="text-[17px] sm:text-[18px] font-bold text-[#263548] leading-tight truncate">
              {displayName}
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[#8995A5] font-medium leading-none mt-[3px]">
              Novo Aporte
            </DialogDescription>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Campo Valor do Aporte */}
          <div className="space-y-1.5">
            <Label
              htmlFor="aporte-amount"
              className="text-[14px] font-medium text-[#64748B] flex items-center gap-1.5 leading-snug"
            >
              <DynamicIcon name="DollarSign" className="h-3.5 w-3.5 text-[#8995A5]" />
              Valor do Aporte
            </Label>
            <div className="relative">
              <CurrencyBR
                value={amount}
                onChange={(val) => {
                  setAmount(val);
                  if (errors.amount) setErrors((prev) => ({ ...prev, amount: false }));
                }}
                placeholder="R$ 0,00"
                className={cn(
                  "input-3d-premium w-full h-11 px-3.5 text-[15px] font-semibold text-[#263548] rounded-[12px] bg-white transition-all tabular-nums",
                  errors.amount && "border-destructive"
                )}
                autoFocus
              />
            </div>
            {errors.amount && (
              <span className="text-[11px] font-medium text-red-500">
                Informe um valor maior que zero.
              </span>
            )}
          </div>

          {/* Campo Data do Aporte */}
          <div className="space-y-1.5">
            <Label className="text-[14px] font-medium text-[#64748B] flex items-center gap-1.5 leading-snug">
              <DynamicIcon name="Calendar" className="h-3.5 w-3.5 text-[#8995A5]" />
              Data do Aporte
            </Label>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDatePickerOpen(true)}
              className={cn(
                "input-3d-premium w-full h-11 justify-start text-left font-semibold text-[15px] text-[#263548] rounded-[12px] bg-white hover:bg-white px-3.5",
                errors.date && "border-destructive"
              )}
            >
              <DynamicIcon name="Calendar" className="mr-2 h-4 w-4 text-[#287ED1] shrink-0" />
              {date ? (
                formatInTimeZone(date, TARGET_TIMEZONE, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
              ) : (
                <span className="text-[#A0AAB8] font-normal">Selecione a data</span>
              )}
            </Button>
            {errors.date && (
              <span className="text-[11px] font-medium text-red-500">
                Data do aporte é obrigatória e deve respeitar os limites do investimento.
              </span>
            )}
          </div>

          <DatePickerModal
            isOpen={isDatePickerOpen}
            setIsOpen={setIsDatePickerOpen}
            date={date}
            onSelect={(newDate) => {
              if (newDate) {
                setDate(newDate);
                if (errors.date) setErrors((prev) => ({ ...prev, date: false }));
              }
              setIsDatePickerOpen(false);
            }}
          />

          {/* Rodapé com Botões */}
          <div className="flex items-center gap-2.5 pt-3 border-t border-[#E3EAF2]">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="flex-1 rounded-[12px] font-semibold !text-[#526174] bg-[#F5F7FA] hover:bg-[#EBEEF4] border border-[#E3EAF2] transition-all active:scale-[0.98] h-11 text-[14px] sm:text-[15px] shadow-[0_1px_2px_rgba(15,23,42,0.04),inset_0_1px_0_rgba(255,255,255,0.85)]"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 rounded-[12px] font-bold !text-white border-none transition-all active:scale-[0.98] hover:brightness-[1.05] h-11 text-[14px] sm:text-[15px]"
              style={{
                background: "linear-gradient(180deg, #287ED1 0%, #1768B5 100%)",
                boxShadow: "0 2px 6px rgba(23, 104, 181, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.24)",
              }}
            >
              {isSubmitting ? "Salvando..." : "Salvar Aporte"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};


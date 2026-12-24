import React, { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { isValid } from "date-fns";
import DynamicIcon from "@/components/DynamicIcon";

interface InstallmentPreviewProps {
  valor: number | undefined;
  numeroParcelas: number;
  dataVencimento: Date | undefined;
  isMobile: boolean;
}

export const InstallmentPreview: React.FC<InstallmentPreviewProps> = ({
  valor,
  numeroParcelas,
  dataVencimento,
  isMobile,
}) => {
  const summary = useMemo(() => {
    if (valor === undefined || valor <= 0 || numeroParcelas <= 1 || !dataVencimento || !isValid(dataVencimento)) {
      return null;
    }

    const valorParcela = valor / numeroParcelas;
    return {
      totalInstallments: numeroParcelas,
      valuePerInstallment: valorParcela,
    };
  }, [valor, numeroParcelas, dataVencimento]);

  if (!summary) {
    return null;
  }

  return (
    <Card
      className={cn(
        "animate-fade-in rounded-xl flex flex-col gap-1",
        isMobile
          ? "py-1.5 px-3 shadow-none bg-[#FFF4F5] border border-[#F1D4D8] antialiased"
          : "py-2 shadow-sm bg-soft-red/20 border border-soft-red"
      )}
      style={isMobile ? { fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" } : undefined}
    >
      {/* Título centralizado e menor */}
      <h3 className={cn(
        "text-center",
        isMobile ? "text-[11.5px] font-medium text-[#7C5A60] tracking-[-0.005em] leading-tight" : "text-sm text-muted-foreground"
      )}>
        Pré-visualização das Parcelas
      </h3>
      <div className={cn("flex items-center justify-center", isMobile ? "gap-1.5" : "gap-1")}>
        <DynamicIcon
          name="CreditCard"
          className={cn(isMobile ? "h-[17px] w-[17px] text-[#E14B54] shrink-0" : "h-6 w-6 text-destructive")}
          strokeWidth={isMobile ? 2.2 : undefined}
        />
        <p className={cn(
          isMobile
            ? "font-bold text-[#D9434D] text-[15.5px] tabular-nums tracking-[-0.015em] leading-tight"
            : "font-semibold text-destructive text-lg"
        )}>
          {summary.totalInstallments}x de R$ {summary.valuePerInstallment.toFixed(2)}
        </p>
      </div>
    </Card>
  );
};

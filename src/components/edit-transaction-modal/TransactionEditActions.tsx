import React from "react";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/useProfile";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import DynamicIcon from "@/components/DynamicIcon";
import { cn } from "@/lib/utils";
import { Lock, Save, Trash, Trash2 } from "lucide-react";

interface TransactionEditActionsProps {
  onTriggerDeleteConfirmation: () => void;
  onSave: (e?: React.FormEvent) => void;
  onCancel: () => void;
  isSaving: boolean;
  isDeleting: boolean;
  isMobile: boolean;
  isRecurringTransaction: boolean;
  className?: string;
}

export const TransactionEditActions: React.FC<TransactionEditActionsProps> = ({
  onTriggerDeleteConfirmation,
  onSave,
  onCancel,
  isSaving,
  isDeleting,
  isMobile,
  isRecurringTransaction,
  className,
}) => {
  const { user } = useAuth();
  const { data: profile } = useProfile(user?.id);
  const isExpired = profile?.isExpired;

  const handleBlockedClick = (e: React.MouseEvent) => {
    e.preventDefault();
    toast.error("🔒 Sua assinatura expirou. Renove para voltar a editar seus dados.", { duration: 2000 });
    setTimeout(() => {
      window.dispatchEvent(new Event("open-subscription-modal"));
    }, 2000);
  };

  const isLoading = isSaving || isDeleting;

  return (
    <div className={cn("grid grid-cols-2 gap-2.5 w-full pt-1.5", className)}>
      <Button
        type="button"
        onClick={onTriggerDeleteConfirmation}
        className="w-full rounded-[12px] font-bold tracking-[0.1px] border border-[#F4CDD2] transition-all active:scale-[0.98] text-[16px] h-[44px] flex items-center justify-center gap-[6px] bg-[#FFF0F1] text-[#D9434D] hover:bg-[#FFE4E7] hover:border-[#EEBCC3] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]"
        disabled={isLoading}
      >
        <Trash2 className="w-[17px] h-[17px] text-[#D9434D]" strokeWidth={2.3} />
        Excluir
      </Button>

      <Button
        type={isExpired ? "button" : "submit"}
        className={cn(
          "w-full rounded-[12px] font-bold tracking-[0.1px] text-white border-none transition-all active:scale-[0.98] text-[16px] h-[44px] flex items-center justify-center gap-[6px] hover:brightness-[0.97]",
          isExpired && "opacity-80"
        )}
        style={{
          background: "linear-gradient(180deg, #20AD75 0%, #119765 100%)",
          boxShadow: "0 3px 8px rgba(17, 151, 101, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.26)",
        }}
        disabled={!isExpired && isLoading}
        onClick={isExpired ? handleBlockedClick : onSave}
      >
        {isLoading && !isExpired ? "Salvando..." : (
          <>
            <Save className="w-[17px] h-[17px]" strokeWidth={2.3} />
            Salvar
          </>
        )}
        {isExpired && <span className="ml-1 text-[16px]">🔒</span>}
      </Button>
    </div>
  );
};

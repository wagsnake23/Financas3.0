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
        className="w-full rounded-[12px] font-semibold tracking-[-0.01em] border border-[#F5CCD1] transition-all hover:-translate-y-[1px] active:translate-y-[1px] active:scale-[0.98] text-[16px] h-[44px] flex items-center justify-center gap-[6px] bg-[#FFF1F2] text-[#D63E49] hover:bg-[#FFE4E7] hover:border-[#EEBAC1] antialiased"
        style={{
          boxShadow: "0 1px 2px rgba(214, 62, 73, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
          fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        }}
        disabled={isLoading}
      >
        <Trash2 className="w-[17px] h-[17px] text-[#D63E49]" strokeWidth={2.2} />
        Excluir
      </Button>

      <Button
        type={isExpired ? "button" : "submit"}
        className={cn(
          "w-full rounded-[12px] font-semibold tracking-[-0.01em] text-white border-none transition-all hover:-translate-y-[1px] active:translate-y-[1px] active:scale-[0.98] text-[16px] h-[44px] flex items-center justify-center gap-[6px] antialiased",
          isExpired && "opacity-80"
        )}
        style={{
          background: "linear-gradient(180deg, #20B978 0%, #078A50 100%)",
          boxShadow: "0 1px 2px rgba(7, 138, 80, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.28), inset 0 -1px 0 rgba(5, 86, 50, 0.18)",
          fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        }}
        disabled={!isExpired && isLoading}
        onClick={isExpired ? handleBlockedClick : onSave}
      >
        {isLoading && !isExpired ? "Salvando..." : (
          <>
            <Save className="w-[17px] h-[17px]" strokeWidth={2.2} />
            Salvar
          </>
        )}
        {isExpired && <span className="ml-1 text-[16px]">🔒</span>}
      </Button>
    </div>
  );
};

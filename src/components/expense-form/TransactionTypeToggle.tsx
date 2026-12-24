import React from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Label } from "@/components/ui/label";
import DynamicIcon from "@/components/DynamicIcon";
import { cn } from "@/lib/utils";

interface TransactionTypeToggleProps {
  isRecurring: boolean;
  onSelectAvulsa: () => void;
  onSelectRecorrente: () => void;
  isMobile: boolean;
}

export const TransactionTypeToggle: React.FC<TransactionTypeToggleProps> = ({
  isRecurring,
  onSelectAvulsa,
  onSelectRecorrente,
  isMobile,
}) => {
  return (
    <div className="w-full">
      <ToggleGroup
        type="single"
        value={isRecurring ? "recorrente" : "avulsa"}
        onValueChange={(value) => {
          if (value === "recorrente") {
            onSelectRecorrente();
          } else {
            onSelectAvulsa();
          }
        }}
        className={cn("w-full justify-center", isMobile ? "gap-x-2" : "gap-x-4")}
      >
        <ToggleGroupItem
          value="avulsa"
          className={cn(
            "flex-1 rounded-xl flex items-center justify-center transition-all duration-200 !opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6535B]/45 focus-visible:ring-offset-1 antialiased",
            isMobile
              ? cn(
                  "btn-3d !h-[39px] py-0.5 text-sm",
                  !isRecurring
                    ? "!text-white font-bold border-none shadow-[0_2px_4px_rgba(0,0,0,0.05)]"
                    : "toggle-btn-inset toggle-btn-inset-red !text-[#64748B] font-medium"
                )
              : !isRecurring
                ? "!text-white font-semibold text-[14.5px] tracking-[-0.01em] shadow-none"
                : "!bg-white !text-[#475569] font-medium text-[14.5px] tracking-[-0.01em] hover:!bg-[#F8FAFC] hover:!border-[#CBD7E8]"
          )}
          style={
            isMobile
              ? (!isRecurring ? { "--cor-topo": "#EE5D5D", "--cor-base": "#E54D4D", opacity: 1 } as any : undefined)
              : !isRecurring
                ? {
                    background: "linear-gradient(180deg, #EE5F66 0%, #E14B54 55%, #D63F49 100%)",
                    border: "1px solid rgba(185, 38, 50, 0.28)",
                    boxShadow: "none",
                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                    opacity: 1,
                  } as any
                : {
                    background: "#FFFFFF",
                    border: "1px solid #E2EAF4",
                    borderTopColor: "#D7E2F0",
                    boxShadow: "inset 0 1.5px 2.5px rgba(30, 58, 110, 0.03)",
                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                    opacity: 1,
                  } as any
          }
        >
          <DynamicIcon
            name="Zap"
            className={cn(
              "mr-2 h-4 w-4 transition-colors shrink-0",
              !isRecurring ? "!text-white" : "!text-[#94A3B8]"
            )}
            strokeWidth={isMobile ? undefined : 2.2}
          />{" "}
          Avulsa
        </ToggleGroupItem>
        <ToggleGroupItem
          value="recorrente"
          className={cn(
            "flex-1 rounded-xl flex items-center justify-center transition-all duration-200 !opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6535B]/45 focus-visible:ring-offset-1 antialiased",
            isMobile
              ? cn(
                  "btn-3d !h-[39px] py-0.5 text-sm",
                  isRecurring
                    ? "!text-white font-bold border-none shadow-[0_2px_4px_rgba(0,0,0,0.05)]"
                    : "toggle-btn-inset toggle-btn-inset-red !text-[#64748B] font-medium"
                )
              : isRecurring
                ? "!text-white font-semibold text-[14.5px] tracking-[-0.01em] shadow-none"
                : "!bg-white !text-[#475569] font-medium text-[14.5px] tracking-[-0.01em] hover:!bg-[#F8FAFC] hover:!border-[#CBD7E8]"
          )}
          style={
            isMobile
              ? (isRecurring ? { "--cor-topo": "#EE5D5D", "--cor-base": "#E54D4D", opacity: 1 } as any : undefined)
              : isRecurring
                ? {
                    background: "linear-gradient(180deg, #EE5F66 0%, #E14B54 55%, #D63F49 100%)",
                    border: "1px solid rgba(185, 38, 50, 0.28)",
                    boxShadow: "none",
                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                    opacity: 1,
                  } as any
                : {
                    background: "#FFFFFF",
                    border: "1px solid #E2EAF4",
                    borderTopColor: "#D7E2F0",
                    boxShadow: "inset 0 1.5px 2.5px rgba(30, 58, 110, 0.03)",
                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                    opacity: 1,
                  } as any
          }
        >
          <DynamicIcon
            name="Repeat"
            className={cn(
              "mr-2 h-4 w-4 transition-colors shrink-0",
              isRecurring ? "!text-white" : "!text-[#94A3B8]"
            )}
            strokeWidth={isMobile ? undefined : 2.2}
          />{" "}
          Recorrente
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
};

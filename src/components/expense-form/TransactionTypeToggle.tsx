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
            "btn-3d flex-1 rounded-xl flex items-center justify-center transition-all duration-200 !opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6535B]/45 focus-visible:ring-offset-1",
            !isRecurring
              ? "!text-white font-bold border-none shadow-[0_2px_4px_rgba(0,0,0,0.05)]"
              : "toggle-btn-inset toggle-btn-inset-red !text-[#64748B] font-medium",
            isMobile && "!h-[39px] py-0.5 text-sm"
          )}
          style={!isRecurring
            ? { "--cor-topo": "#EE5D5D", "--cor-base": "#E54D4D", opacity: 1 } as any
            : undefined
          }
        >
          <DynamicIcon
            name="Zap"
            className={cn(
              "mr-2 h-4 w-4 transition-colors",
              !isRecurring ? "!text-white" : "!text-[#94A3B8]"
            )}
          />{" "}
          Avulsa
        </ToggleGroupItem>
        <ToggleGroupItem
          value="recorrente"
          className={cn(
            "btn-3d flex-1 rounded-xl flex items-center justify-center transition-all duration-200 !opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6535B]/45 focus-visible:ring-offset-1",
            isRecurring
              ? "!text-white font-bold border-none shadow-[0_2px_4px_rgba(0,0,0,0.05)]"
              : "toggle-btn-inset toggle-btn-inset-red !text-[#64748B] font-medium",
            isMobile && "!h-[39px] py-0.5 text-sm"
          )}
          style={isRecurring
            ? { "--cor-topo": "#EE5D5D", "--cor-base": "#E54D4D", opacity: 1 } as any
            : undefined
          }
        >
          <DynamicIcon
            name="Repeat"
            className={cn(
              "mr-2 h-4 w-4 transition-colors",
              isRecurring ? "!text-white" : "!text-[#94A3B8]"
            )}
          />{" "}
          Recorrente
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
};

import React from "react";
import { cn } from "@/lib/utils";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Check, Clock } from "lucide-react";

interface RevenueStatusToggleProps {
  status: string;
  setStatus: (status: string) => void;
  isMobile: boolean;
}

export const RevenueStatusToggle: React.FC<RevenueStatusToggleProps> = ({
  status,
  setStatus,
  isMobile,
}) => {
  const isReceived = status === "Recebida";

  return (
    <div className="w-full flex justify-center">
      <RadioGroup
        value={status}
        onValueChange={(value) => setStatus(value)}
        className="flex items-center gap-3"
      >
        {/* === RECEBIDA === */}
        <label
          htmlFor="status-received"
          className={cn(
            "flex items-center gap-2 cursor-pointer select-none px-3.5 py-1.5 rounded-full border transition-all duration-150",
            isReceived
              ? "bg-[#E0F5E9] border-[#B2E3C8]"
              : "bg-transparent border-transparent hover:bg-[#E0F5E9]/40"
          )}
        >
          <RadioGroupItem
            value="Recebida"
            id="status-received"
            className={cn(
              "relative flex items-center justify-center transition-all",
              "w-[18px] h-[18px] rounded-full border",
              isReceived
                ? "bg-[#159B62] border-[#159B62]"
                : "border-[#C8DFD4] bg-white"
            )}
          >
            {isReceived && (
              <Check
                className="absolute text-white w-[13px] h-[13px]"
                strokeWidth={4}
              />
            )}
          </RadioGroupItem>

          <span
            className={cn(
              "text-sm",
              isReceived ? "text-[#159B62] font-bold" : "text-[#64748B] font-semibold",
              isMobile && "text-xs"
            )}
          >
            Recebida
          </span>
        </label>

        {/* === PENDENTE === */}
        <label
          htmlFor="status-pending"
          className={cn(
            "flex items-center gap-2 cursor-pointer select-none px-3.5 py-1.5 rounded-full border transition-all duration-150",
            !isReceived
              ? "bg-[#FFF4E9] border-[#F4D3AF]"
              : "bg-transparent border-transparent hover:bg-[#FFF4E9]/50"
          )}
        >
          <RadioGroupItem
            value="Pendente"
            id="status-pending"
            className={cn(
              "relative flex items-center justify-center transition-all !shadow-none !outline-none !ring-0 !ring-offset-0 focus:ring-0 focus:ring-offset-0 focus-visible:ring-0 focus-visible:ring-offset-0",
              "after:content-none data-[state=checked]:after:content-none",
              "w-[18px] h-[18px] rounded-full border",
              !isReceived
                ? "bg-transparent border-none"
                : "border-[#C8DFD4] bg-white"
            )}
          >
            {!isReceived && (
              <Clock
                className="absolute text-[#D68A37] w-[17px] h-[17px]"
                strokeWidth={3}
              />
            )}
          </RadioGroupItem>

          <span
            className={cn(
              "text-sm",
              !isReceived ? "text-[#B86E22] font-bold" : "text-[#64748B] font-semibold",
              isMobile && "text-xs"
            )}
          >
            Pendente
          </span>
        </label>
      </RadioGroup>
    </div>
  );
};

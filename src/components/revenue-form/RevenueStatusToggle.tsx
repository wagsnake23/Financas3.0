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
    <div
      className="w-full flex justify-center antialiased"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
    >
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
              ? "bg-[#E6F7EE] border-[#B8E6CE]"
              : "bg-transparent border-transparent hover:bg-[#E6F7EE]/50"
          )}
        >
          <RadioGroupItem
            value="Recebida"
            id="status-received"
            className={cn(
              "relative flex items-center justify-center transition-all !shadow-none !outline-none",
              "after:content-none data-[state=checked]:after:content-none",
              "w-[18px] h-[18px] rounded-full border",
              isReceived
                ? "bg-[#1BA366] border-[#158F58]"
                : "border-[#CBD5E1] bg-white"
            )}
          >
            {isReceived && (
              <Check
                className="absolute text-white w-[12px] h-[12px]"
                strokeWidth={3}
              />
            )}
          </RadioGroupItem>

          <span
            className={cn(
              "leading-none tracking-[-0.01em]",
              isReceived ? "text-[#159B62] font-semibold" : "text-[#64748B] font-medium",
              isMobile ? "text-[13px]" : "text-[14px]"
            )}
          >
            Recebida
          </span>
        </label>

        {/* === PENDENTE === */}
        <label
          htmlFor="status-pending"
          className="flex items-center gap-2 cursor-pointer select-none px-3.5 py-1.5 rounded-full border border-transparent bg-transparent transition-all duration-150"
        >
          <RadioGroupItem
            value="Pendente"
            id="status-pending"
            className={cn(
              "relative flex items-center justify-center transition-all !shadow-none !outline-none !ring-0 !ring-offset-0 focus:ring-0 focus:ring-offset-0 focus-visible:ring-0 focus-visible:ring-offset-0",
              "after:content-none data-[state=checked]:after:content-none",
              "w-[19px] h-[19px] rounded-full",
              !isReceived
                ? "bg-transparent border-none"
                : "border border-[#CBD5E1] bg-white"
            )}
          >
            {!isReceived && (
              <Clock
                className="absolute text-[#D9822B] w-[19px] h-[19px]"
                strokeWidth={2.4}
              />
            )}
          </RadioGroupItem>

          <span
            className={cn(
              "leading-none tracking-[-0.01em]",
              !isReceived ? "text-[#C4721E] font-semibold" : "text-[#64748B] font-medium",
              isMobile ? "text-[13px]" : "text-[14px]"
            )}
          >
            Pendente
          </span>
        </label>
      </RadioGroup>
    </div>
  );
};

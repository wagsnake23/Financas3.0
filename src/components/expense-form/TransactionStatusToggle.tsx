import React from "react";
import { cn } from "@/lib/utils";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Check, Clock } from "lucide-react";

interface TransactionStatusToggleProps {
  isPaid: boolean;
  setIsPaid: (paid: boolean) => void;
  isMobile: boolean;
}

export const TransactionStatusToggle: React.FC<
  TransactionStatusToggleProps
> = ({ isPaid, setIsPaid, isMobile }) => {
  if (isMobile) {
    return (
      <div className="w-full h-full text-center">
        <span className={cn(
          "font-bold mb-1.5 inline-block text-[13px]", 
          isPaid ? "text-[#159B62]" : "text-[#D9434D]"
        )}>
          {isPaid ? "Pago" : "Pendente"}
        </span>
        <div className="h-9 flex items-center justify-center">
          <div
            onClick={() => setIsPaid(!isPaid)}
            className={cn(
              "w-[38px] h-[20px] rounded-full p-[2px] transition-all duration-300 border cursor-pointer flex items-center",
              isPaid
                ? "bg-[#20A66A] border-transparent shadow-[inset_0_1px_3px_rgba(0,0,0,0.18),_0_1px_2px_rgba(21,155,98,0.32)]"
                : "bg-[#E6535B] border-transparent shadow-[inset_0_1px_3px_rgba(0,0,0,0.18),_0_1px_2px_rgba(217,67,77,0.30)]"
            )}
          >
            <div
              className={cn(
                "w-[16px] h-[16px] rounded-full transition-transform duration-300 bg-gradient-to-b from-white to-[#F9FAFB] shadow-[0_2px_3px_rgba(0,0,0,0.16),_0_1px_1px_rgba(0,0,0,0.08),_inset_0_1px_0_rgba(255,255,255,0.9)]",
                isPaid
                  ? "translate-x-[16px]"
                  : "translate-x-0"
              )}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full flex justify-center antialiased"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
    >
      <RadioGroup
        value={isPaid ? "paid" : "pending"}
        onValueChange={(value) => setIsPaid(value === "paid")}
        className="flex items-center gap-8"
      >
        {/* === PAGO === */}
        <label
          htmlFor="status-paid"
          className="flex items-center gap-2 cursor-pointer select-none group"
        >
          <RadioGroupItem
            value="paid"
            id="status-paid"
            className={cn(
              "relative flex items-center justify-center transition-all !shadow-none !outline-none",
              "after:content-none data-[state=checked]:after:content-none",
              "w-[19px] h-[19px] rounded-full border",
              isPaid
                ? "bg-[#1FB663] border-[#189E54]"
                : "border-[#CBD5E1] bg-white group-hover:border-[#94A3B8]"
            )}
          >
            {isPaid && (
              <Check
                className="absolute text-white w-[12px] h-[12px]"
                strokeWidth={3}
              />
            )}
          </RadioGroupItem>

          <span
            className={cn(
              "text-[14px] leading-none tracking-[-0.01em] transition-colors",
              isPaid ? "text-[#159B62] font-semibold" : "text-[#64748B] font-medium group-hover:text-[#475569]"
            )}
          >
            Pago
          </span>
        </label>

        {/* === PENDENTE === */}
        <label
          htmlFor="status-pending"
          className="flex items-center gap-2 cursor-pointer select-none group"
        >
          <RadioGroupItem
            value="pending"
            id="status-pending"
            className={cn(
              "relative flex items-center justify-center transition-all !shadow-none !outline-none !ring-0 !ring-offset-0 focus:ring-0 focus:ring-offset-0 focus-visible:ring-0 focus-visible:ring-offset-0",
              "after:content-none data-[state=checked]:after:content-none",
              "w-[19px] h-[19px] rounded-full",
              !isPaid
                ? "bg-transparent border-none"
                : "border border-[#CBD5E1] bg-white group-hover:border-[#94A3B8]"
            )}
          >
            {!isPaid && (
              <Clock
                className="absolute text-[#D9822B] w-[19px] h-[19px]"
                strokeWidth={2.4}
              />
            )}
          </RadioGroupItem>

          <span
            className={cn(
              "text-[14px] leading-none tracking-[-0.01em] transition-colors",
              !isPaid ? "text-[#C4721E] font-semibold" : "text-[#64748B] font-medium group-hover:text-[#475569]"
            )}
          >
            Pendente
          </span>
        </label>
      </RadioGroup>
    </div>
  );
};

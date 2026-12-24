import React, { useState } from "react";
import { cn, formatInTimeZone, TARGET_TIMEZONE } from "@/lib/utils";
import { ptBR } from "date-fns/locale";
import { Check, CheckCircle2, Clock, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

interface TransactionStatusBarProps {
    isPaid: boolean;
    setIsPaid: (paid: boolean) => void;
    paidAtTimestamp: string | null;
    setPaidAtTimestamp: (timestamp: string | null) => void;
    transactionType: "income" | "expense";
    isMobile: boolean;
}

export const TransactionStatusBar: React.FC<TransactionStatusBarProps> = ({
    isPaid,
    setIsPaid,
    paidAtTimestamp,
    setPaidAtTimestamp,
    transactionType,
    isMobile,
}) => {
    const [isPopoverOpen, setIsPopoverOpen] = useState(false);

    const statusLabel = isPaid
        ? (transactionType === "income" ? "Recebido" : "Pago")
        : "Pendente";

    const handleStatusChange = (newIsPaid: boolean) => {
        if (newIsPaid !== isPaid) {
            setIsPaid(newIsPaid);
            if (newIsPaid) {
                if (!paidAtTimestamp) {
                    setPaidAtTimestamp(new Date().toISOString());
                }
            } else {
                setPaidAtTimestamp(null);
            }
        }
        setIsPopoverOpen(false);
    };

    const formattedDate = paidAtTimestamp
        ? formatInTimeZone(paidAtTimestamp, TARGET_TIMEZONE, "dd MMM yyyy 'às' HH:mm", {
            locale: ptBR,
        })
        : "";

    return (
        <div className={cn(
            "flex items-center justify-between gap-2 transition-all duration-200 text-gray-800 border-b border-[#DCE8F7]",
            "pt-[2px] pb-[10px]",
            isMobile ? "mx-2 mt-0 mb-[10px]" : "mx-3 mt-0 mb-[14px]"
        )}>
            {/* Left side: Status and Info */}
            <div className={cn("flex items-center min-w-0 flex-1", isMobile ? "gap-1.5" : "gap-2")}>
                <div className="inline-flex items-center gap-1.5 shrink-0 py-[4px] bg-transparent border-none">
                    {isPaid ? (
                        <span className="flex items-center justify-center w-[14px] h-[14px] rounded-full bg-[#20AD75] shrink-0">
                            <Check className="text-white w-[9px] h-[9px]" strokeWidth={3.5} />
                        </span>
                    ) : (
                        <Clock className="text-[#1D6CC0] w-[14px] h-[14px] shrink-0" strokeWidth={2.35} />
                    )}
                    <span className={cn(
                        "text-[12.5px] font-semibold tracking-[-0.01em] leading-none whitespace-nowrap",
                        isPaid ? "text-[#119765]" : "text-[#1D6CC0]"
                    )}>
                        {statusLabel}
                    </span>
                </div>

                {isPaid && paidAtTimestamp && (
                    <div className={cn("flex items-center min-w-0", isMobile ? "gap-1" : "gap-1.5")}>
                        <span className="text-[#94A3B8] text-[10px] shrink-0 font-bold leading-none">•</span>
                        <span className={cn(
                            "relative top-[2px] text-[#5B6E87] font-semibold whitespace-nowrap truncate leading-none tracking-[-0.01em]",
                            isMobile ? "text-[11.5px]" : "text-[12.5px]"
                        )}>
                            {formattedDate}
                        </span>
                    </div>
                )}
            </div>

            {/* Right side: Action (Popover) */}
            <div className="flex items-center shrink-0">
                <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
                    <PopoverTrigger asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className={cn(
                                "bg-white/85 hover:bg-white text-[#2476C9] hover:text-[#1A5FA6] font-semibold tracking-[-0.01em] border border-[#D4E3F5] hover:border-[#BDD5F0] shadow-[0_1px_2px_rgba(30,58,138,0.05),inset_0_1px_0_rgba(255,255,255,0.95)] h-7 px-2.5 rounded-[10px] flex items-center gap-1 transition-all active:scale-[0.98]",
                                isMobile ? "text-[12px]" : "text-[12.5px]"
                            )}
                        >
                            Alterar
                            <ChevronDown className="w-3.5 h-3.5" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className={cn(
                        "p-2 rounded-2xl border-none shadow-xl bg-white/95 backdrop-blur-sm",
                        isMobile ? "w-40" : "w-[185px]"
                    )} align="end">
                        <div className="space-y-1">
                            <div 
                                onClick={() => handleStatusChange(true)}
                                className={cn(
                                    "flex items-center justify-between p-2 rounded-xl transition-colors cursor-pointer",
                                    isPaid ? "bg-slate-100/80" : "hover:bg-gray-50"
                                )}
                            >
                                <span className={cn(
                                    "text-sm font-medium",
                                    isPaid ? "text-slate-500" : "text-gray-900"
                                )}>{transactionType === "income" ? "Recebido" : "Pago"}</span>
                                {isPaid && <Check className="w-[15px] h-[15px] text-[#1DA554] shrink-0" strokeWidth={3} />}
                            </div>
                            <div 
                                onClick={() => handleStatusChange(false)}
                                className={cn(
                                    "flex items-center justify-between p-2 rounded-xl transition-colors cursor-pointer",
                                    !isPaid ? "bg-slate-100/80" : "hover:bg-gray-50"
                                )}
                            >
                                <span className={cn(
                                    "text-sm font-medium",
                                    !isPaid ? "text-slate-500" : "text-gray-900"
                                )}>Pendente</span>
                                {!isPaid && <Check className="w-[15px] h-[15px] text-[#1DA554] shrink-0" strokeWidth={3} />}
                            </div>
                        </div>
                    </PopoverContent>
                </Popover>
            </div>
        </div>
    );
};

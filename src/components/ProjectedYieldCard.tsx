import { Card } from "@/components/ui/card";
import DynamicIcon from "./DynamicIcon";
import { cn, formatCurrency } from "@/lib/utils";

interface ProjectedYieldCardProps {
    isMobile?: boolean;
    chartContent?: React.ReactNode;
    annualTotalValue?: number;
    annualTotalLabel?: string;
    mainStatValue: number;
    projectedPatrimonyValue?: number;
    projectedPatrimonyLabel?: string;
    topRightContent?: React.ReactNode;
}

export const ProjectedYieldCard = ({
    isMobile,
    chartContent,
    annualTotalValue,
    annualTotalLabel,
    mainStatValue,
    projectedPatrimonyValue,
    projectedPatrimonyLabel,
    topRightContent,
}: ProjectedYieldCardProps) => {
    const renderPremiumCurrency = (val: number) => {
        const formatted = formatCurrency(val);
        const match = formatted.match(/^(-?\s*R\$)\s*(.+)$/);
        if (!match) return formatted;
        return (
            <span className="inline-flex items-baseline whitespace-nowrap">
                <span className="text-[0.85em] font-semibold mr-[0.18em] tracking-[-0.02em]">
                    {match[1]}
                </span>
                <span>{match[2]}</span>
            </span>
        );
    };

    return (
        <Card
            style={{
                background: "radial-gradient(circle at top right, rgba(255,255,255,0.88), transparent 58%), linear-gradient(145deg, #FAF7FF 0%, #F4EEFF 48%, #EDE5FE 100%)",
                border: "1px solid rgba(124, 58, 237, 0.18)",
                backgroundClip: "padding-box",
                backdropFilter: "blur(12px)",
                WebkitBackdropFilter: "blur(12px)",
                outline: "none",
                boxShadow: "0 2px 10px -2px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 rgba(124, 58, 237, 0.08)",
                fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            }}
            className={cn(
                "rounded-[24px] flex flex-col relative transition-all duration-300 animate-fade-in overflow-hidden antialiased",
                isMobile ? "p-4 min-h-[140px]" : "p-7 h-full min-h-[200px]"
            )}>
            {/* Formas orgânicas temáticas de fundo */}
            <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden rounded-[24px]" style={{ zIndex: 0 }}>
                <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox={isMobile ? "0 0 400 180" : "0 0 500 220"}>
                    <defs>
                        <linearGradient id={isMobile ? "wave-grad-yield-mob" : "wave-grad-yield-desk"} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.75" />
                            <stop offset="100%" stopColor="#FFFFFF" stopOpacity={isMobile ? "0.15" : "0.12"} />
                        </linearGradient>
                    </defs>
                    {/* Curva suave superior */}
                    <path d={isMobile ? "M 60,0 C 150,55 240,65 380,15 L 400,0 Z" : "M 80,0 C 180,60 300,75 480,20 L 500,0 Z"} fill="rgba(255,255,255,0.5)" />
                    {/* Onda orgânica inferior */}
                    <path d={isMobile ? "M 0,180 Q 120,115 220,135 T 400,85 L 400,180 Z" : "M 0,220 Q 150,135 280,165 T 500,105 L 500,220 Z"} fill={`url(#${isMobile ? "wave-grad-yield-mob" : "wave-grad-yield-desk"})`} />
                </svg>
            </div>

            <div className="flex flex-col h-full w-full justify-between relative z-20">
                <div className="flex justify-between items-start mb-1 -mt-[2px] w-full">
                    <div className="flex items-center gap-3">
                        <div className="flex flex-col gap-0">
                            <div className="flex items-center gap-1.5 -translate-y-[2px] mb-[1px]">
                                <DynamicIcon 
                                    name="LineChart" 
                                    className={cn("shrink-0", isMobile ? "w-[17px] h-[17px]" : "w-[19px] h-[19px]")} 
                                    style={{ 
                                        color: "#6D28D9",
                                        filter: "drop-shadow(0 1px 0 rgba(255, 255, 255, 0.85)) drop-shadow(0 2px 3px rgba(109, 40, 217, 0.22))"
                                    }} 
                                    strokeWidth={2.35}
                                />
                                <h2 
                                    className={cn("font-semibold tracking-[-0.015em]", isMobile ? "text-[15px]" : "text-[16.5px]")} 
                                    style={{ 
                                        color: "#6D28D9",
                                        textShadow: "none"
                                    }}
                                >
                                    Projeção Mensal
                                </h2>
                            </div>
                            <p
                                className={cn(
                                    "font-bold text-[#1E293B] leading-none tracking-[-0.03em] mt-0",
                                    isMobile ? "text-[19px]" : "text-[23px]"
                                )}
                                style={{
                                    fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
                                    fontVariantNumeric: "proportional-nums"
                                }}
                            >
                                {renderPremiumCurrency(mainStatValue)}
                            </p>
                        </div>
                    </div>

                    {/* Navegação direita */}
                    {topRightContent && (
                        <div className="flex items-center">
                            {topRightContent}
                        </div>
                    )}
                </div>

                {chartContent && (
                    <div className={cn("mt-2.5 flex-grow", isMobile && "mt-1.5")}>
                        {chartContent}
                    </div>
                )}

                {/* Bottom Section: Integrated with the same logic as StatCard */}
                <div className="mt-4 flex justify-between items-end min-h-[40px]">
                    {/* Left side: Annual Total */}
                    <div className="flex items-end">
                        {annualTotalValue !== undefined && (
                            <div className="flex flex-col items-start gap-0.5 md:gap-1">
                                <p 
                                    className={cn("font-medium leading-none opacity-85 tracking-[-0.01em]", isMobile ? "text-[12.5px]" : "text-[13.5px]")}
                                    style={{ color: "#6D28D9" }}
                                >
                                    {annualTotalLabel || "Projeção Anual"}
                                </p>
                                <p
                                    className={cn("font-bold text-[#1E293B] leading-none tracking-[-0.025em]", isMobile ? "text-[15px]" : "text-[16.5px]")}
                                    style={{
                                        fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
                                        fontVariantNumeric: "proportional-nums"
                                    }}
                                >
                                    {renderPremiumCurrency(annualTotalValue)}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Right side: Patrimony */}
                    <div className="flex items-end">
                        {projectedPatrimonyValue !== undefined && (
                            <div className="flex flex-col items-end gap-0.5 md:gap-1 translate-y-[1px]">
                                <div className="flex items-center gap-1.5" style={{ color: "#6D28D9" }}>
                                    <DynamicIcon name="Wallet" className="hidden md:block h-3.5 w-3.5 opacity-75" strokeWidth={2.2} />
                                    <p className={cn("font-medium leading-none opacity-85 tracking-[-0.01em]", isMobile ? "text-[12.5px]" : "text-[13.5px]")}>
                                        {projectedPatrimonyLabel || "Patrimônio Projetado"}
                                    </p>
                                </div>
                                <p
                                    className={cn("font-bold text-[#1E293B] leading-none tracking-[-0.025em]", isMobile ? "text-[15px]" : "text-[16.5px]")}
                                    style={{
                                        fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
                                        fontVariantNumeric: "proportional-nums"
                                    }}
                                >
                                    {renderPremiumCurrency(projectedPatrimonyValue)}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Card>
    );
};

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CreditCard, Check, Loader2 } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useToast } from "@/contexts/ToastContext";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price: number;
  billing_type?: string | null;
  duration_days?: number | null;
  is_lifetime?: boolean | null;
  badge_text?: string | null;
  badge_color?: string | null;
  is_active?: boolean;
  is_visible?: boolean;
  display_order?: number;
}

const DEFAULT_PLANS: SubscriptionPlan[] = [
  {
    id: "plan-trial",
    code: "trial",
    name: "Trial",
    description: "30 dias gratuitos.",
    price: 0.00,
    duration_days: 30,
    is_lifetime: false,
    badge_text: "🧪",
    display_order: 1
  },
  {
    id: "plan-premium-monthly",
    code: "premium_monthly",
    name: "Premium Mensal",
    description: "Acesso completo por 1 mês.",
    price: 14.90,
    billing_type: "monthly",
    duration_days: 30,
    is_lifetime: false,
    badge_text: "💎",
    display_order: 2
  },
  {
    id: "plan-premium-yearly",
    code: "premium_yearly",
    name: "Premium Anual",
    description: "Acesso completo por 1 ano.",
    price: 99.90,
    billing_type: "yearly",
    duration_days: 365,
    is_lifetime: false,
    badge_text: "💎",
    display_order: 3
  },
  {
    id: "plan-lifetime",
    code: "lifetime",
    name: "Vitalício",
    description: "Pagamento único com acesso permanente.",
    price: 299.90,
    is_lifetime: true,
    badge_text: "👑",
    display_order: 4
  }
];

interface ProfileSubscriptionModalProps {
  currentPlanId?: string;
  subscriptionStatus?: string;
  paymentStatus?: string;
  hasActiveSubscription?: boolean;
  isExpired?: boolean;
  expiresAt?: string | null;
  hideTrigger?: boolean;
  onSelectPlan?: (plan: SubscriptionPlan) => void;
}

export function ProfileSubscriptionModal({ currentPlanId, subscriptionStatus, paymentStatus, hasActiveSubscription, isExpired: globalIsExpired, expiresAt, hideTrigger, onSelectPlan }: ProfileSubscriptionModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [premiumPeriod, setPremiumPeriod] = useState<"monthly" | "yearly">("yearly");
  const isMobile = useIsMobile();
  const { showSuccessToast, showErrorToast } = useToast();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);

  useEffect(() => {
    const handleOpenModal = () => setIsOpen(true);
    window.addEventListener("open-subscription-modal", handleOpenModal);
    return () => window.removeEventListener("open-subscription-modal", handleOpenModal);
  }, []);

  const { data: fetchedPlans } = useQuery({
    queryKey: ["subscription_plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscription_plans" as any)
        .select("*")
        .eq("is_active", true)
        .eq("is_visible", true)
        .order("display_order", { ascending: true });
      
      if (error) {
        console.warn("Using fallback plans (subscription_plans error or empty):", error);
        return DEFAULT_PLANS;
      }
      return (data && data.length > 0) ? (data as unknown as SubscriptionPlan[]) : DEFAULT_PLANS;
    },
    enabled: isOpen,
  });

  const plans = (fetchedPlans && fetchedPlans.length > 0) ? fetchedPlans : DEFAULT_PLANS;

  const trialPlan = plans.find(p => p.code === "trial") || DEFAULT_PLANS[0];
  const premiumMonthlyPlan = plans.find(p => p.code === "premium_monthly") || DEFAULT_PLANS[1];
  const premiumYearlyPlan = plans.find(p => p.code === "premium_yearly") || DEFAULT_PLANS[2];
  const lifetimePlan = plans.find(p => p.code === "lifetime") || DEFAULT_PLANS[3];

  const selectedPremiumPlan = premiumPeriod === "yearly" ? premiumYearlyPlan : premiumMonthlyPlan;

  // Dynamic annual savings calculation
  const monthlyPrice = premiumMonthlyPlan.price > 0 ? premiumMonthlyPlan.price : 14.90;
  const yearlyPrice = premiumYearlyPlan.price > 0 ? premiumYearlyPlan.price : 99.90;
  const savingsValue = Math.max(0, (monthlyPrice * 12) - yearlyPrice);

  const handleSelectPlan = async (plan: SubscriptionPlan) => {
    if (onSelectPlan) {
      onSelectPlan(plan);
    }
    
    try {
      setLoadingPlan(plan.code);
      
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { plan_code: plan.code }
      });
      
      if (error) throw error;
      
      if (data?.success && data?.checkout_url) {
        window.location.href = data.checkout_url;
      } else {
        throw new Error(data?.error || "Erro desconhecido ao gerar checkout");
      }
    } catch (error: any) {
      console.error("Error creating checkout:", error);
      showErrorToast("Não foi possível iniciar o pagamento. Tente novamente em alguns instantes.");
    } finally {
      setLoadingPlan(null);
    }
  };

  const isSubscriptionActive = subscriptionStatus === "active" && paymentStatus === "approved";
  const effectivePlanId = isSubscriptionActive ? (currentPlanId || "trial") : "trial";

  const isPremiumUser = effectivePlanId.startsWith("premium") || effectivePlanId === "premium";
  const isLifetimeUser = effectivePlanId === "lifetime";
  const isTrialUser = effectivePlanId === "trial";

  const isBlocked = subscriptionStatus === "blocked";
  const hasActivePremiumOrLifetime = (isPremiumUser || isLifetimeUser) && !globalIsExpired;

  const formatPrice = (val: number) => {
    return new Intl.NumberFormat("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          <Button className="w-full mt-3 rounded-[16px] bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:opacity-90 text-white font-bold text-[17px] shadow-[0_4px_14px_rgba(37,99,235,0.3)] h-12 transition-all hover:translate-y-[-1px]">
            {isPremiumUser && subscriptionStatus === 'expired' ? (
              <>
                <span className="mr-2 text-lg leading-none">🔄</span>
                Renovar Assinatura
              </>
            ) : (
              <>
                <CreditCard className="w-4 h-4 mr-2 text-white/90" />
                Gerenciar Assinatura
              </>
            )}
          </Button>
        </DialogTrigger>
      )}
      
      <style>{`
        .gerenciar-assinatura-modal:focus,
        .gerenciar-assinatura-modal:focus-visible {
          outline: none !important;
        }
        .gerenciar-assinatura-modal > button {
          background: linear-gradient(180deg, #F06871 0%, #DC4852 100%) !important;
          border: none !important;
          box-shadow: 0 2px 6px rgba(217, 67, 77, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.30) !important;
          transition: transform 0.15s ease, filter 0.15s ease !important;
        }
        .gerenciar-assinatura-modal > button:hover {
          filter: brightness(0.96);
        }
        .gerenciar-assinatura-modal > button:active {
          transform: scale(0.94);
        }
        .gerenciar-assinatura-modal .app-brand-title,
        .gerenciar-assinatura-modal .app-brand-dollar {
          filter: none !important;
          text-shadow: none !important;
        }
      `}</style>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={cn(
          "gerenciar-assinatura-modal rounded-3xl p-5 md:p-6 overflow-x-hidden overflow-y-auto max-h-[90vh] antialiased focus:outline-none",
          isMobile ? "w-[calc(95vw+2px)] max-w-[calc(95vw+2px)]" : "w-full sm:max-w-[425px]"
        )}
        style={{
          background:
            "radial-gradient(circle at top right, rgba(255, 255, 255, 0.94), transparent 58%), linear-gradient(180deg, #FCFDFF 0%, #F7FAFE 52%, #F1F6FC 100%)",
          border: "1px solid rgba(203, 219, 238, 0.78)",
          boxShadow:
            "0 18px 42px -10px rgba(15, 23, 42, 0.14), 0 4px 12px rgba(30, 58, 138, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
          fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        }}
      >
        <DialogHeader className="mb-4 space-y-0 pr-8">
          <div className="flex items-center gap-2">
            <CreditCard className="w-[20px] h-[20px] text-[#1D58C8] shrink-0" strokeWidth={2.25} />
            <DialogTitle className="text-[19px] font-extrabold text-[#173A8A] tracking-[-0.025em] leading-tight">
              Gerenciar Assinatura
            </DialogTitle>
          </div>
          {isBlocked ? (
            <DialogDescription className="text-red-500 font-semibold text-left text-[13px] leading-snug mt-1.5">
              Sua conta está bloqueada. Não é possível realizar upgrades no momento.
            </DialogDescription>
          ) : (
            <DialogDescription className="text-[#64748B] font-medium text-left text-[13px] leading-snug tracking-[-0.005em] mt-1.5">
              Escolha o plano que melhor atende às suas necessidades.
            </DialogDescription>
          )}
        </DialogHeader>

        <div className="flex flex-col gap-2.5 pb-1">
          {/* 1. CARD TRIAL */}
          {(() => {
            const plan = trialPlan;
            const isCurrent = isTrialUser;
            const isExpired = subscriptionStatus === "expired" && isCurrent;

            return (
              <div
                key={plan.code}
                className={cn(
                  "relative flex flex-col px-4 py-3 rounded-[16px] transition-all min-h-[124px] animate-in fade-in slide-in-from-bottom-1 duration-200 ease-out",
                  isExpired
                    ? "bg-red-50/35 border border-[#F2AAAA] shadow-none"
                    : hasActivePremiumOrLifetime && !isCurrent
                      ? "opacity-[0.96]"
                      : ""
                )}
                style={
                  isExpired
                    ? undefined
                    : isCurrent
                      ? {
                          background: "linear-gradient(145deg, #F4F9FF 0%, #EBF3FE 100%)",
                          border: "1px solid rgba(59, 130, 246, 0.28)",
                          boxShadow:
                            "0 3px 10px -2px rgba(37, 99, 235, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.96)",
                        }
                      : {
                          background: "linear-gradient(145deg, #FFFFFF 0%, #F7FAFE 100%)",
                          border: "1px solid rgba(203, 217, 234, 0.72)",
                          boxShadow:
                            "0 2px 8px -2px rgba(15, 23, 42, 0.045), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
                        }
                }
              >
                {isCurrent && (
                  <div className="absolute top-3 right-3">
                    <span className={cn(
                      "inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border",
                      isExpired
                        ? "bg-red-100 text-red-700 border-red-200"
                        : "bg-white/95 border-emerald-200/80 text-emerald-700 shadow-[0_1px_2px_rgba(16,185,129,0.08)]"
                    )}>
                      {isExpired ? "Plano Expirado" : "Plano Atual"}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2 mb-0.5">
                  <span
                    className="text-lg leading-none select-none"
                    style={{ filter: "drop-shadow(0 1.5px 2px rgba(15, 23, 42, 0.14))" }}
                  >
                    🧪
                  </span>
                  <h3 className={cn("text-[15.5px] font-bold tracking-[-0.02em]", isExpired ? "text-red-700" : "text-[#15804D]")}>
                    Trial {isExpired ? "Expirado" : ""}
                  </h3>
                </div>
                
                <p className={cn("mb-1.5 pr-16 text-[12px] font-medium leading-tight tracking-[-0.005em]", 
                  isExpired ? "text-slate-400" : (hasActivePremiumOrLifetime && !isCurrent) ? "text-[#64748B]" : "text-[#64748B]"
                )}>
                  {plan.description || "30 dias gratuitos."}
                </p>
                
                <div className="flex items-center justify-between mt-auto">
                  <span
                    className={cn("font-bold flex items-baseline gap-0.5", 
                      isExpired ? "text-slate-400" :
                      isCurrent ? "text-[#1E3A8B]" : "text-[#1E293B]"
                    )}
                    style={{
                      fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
                      fontVariantNumeric: "proportional-nums",
                    }}
                  >
                    <span className="text-[13.5px] font-semibold opacity-75">R$</span>
                    <span className={cn("tracking-[-0.03em]", isCurrent && !isExpired ? "text-[25px]" : "text-[22px]")}>
                      {formatPrice(plan.price)}
                    </span>
                  </span>
                  
                  {isCurrent && isExpired && (
                    <span className="text-[12px] font-medium text-[#5B6475] text-right max-w-[125px] leading-tight flex-shrink-0">
                      Seu período gratuito terminou.
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 2. CARD PREMIUM */}
          {(() => {
            const isCurrent = isPremiumUser;
            const isExpired = subscriptionStatus === "expired" && isCurrent;
            const isInferior = isLifetimeUser;
            const isHighlighted = isCurrent && !isExpired;

            const activePremiumPlan = plans.find(p => p.code === effectivePlanId) || selectedPremiumPlan;
            const plan = isHighlighted ? activePremiumPlan : selectedPremiumPlan;
            const displayedPeriod = isHighlighted 
              ? (plan.code === "premium_yearly" ? "yearly" : "monthly") 
              : premiumPeriod;

            return (
              <div
                key="card-premium"
                className={cn(
                  "relative flex flex-col px-4 py-3 rounded-[16px] transition-all min-h-[124px] animate-in fade-in slide-in-from-bottom-1 duration-200 ease-out delay-75 fill-mode-backwards",
                  isInferior || (isBlocked && !isCurrent)
                    ? "opacity-[0.97] cursor-default"
                    : isExpired
                      ? "bg-red-50/50 border border-red-200/60 shadow-[0_2px_10px_rgba(239,68,68,0.05)]"
                      : ""
                )}
                style={
                  isExpired
                    ? undefined
                    : isHighlighted
                      ? {
                          background:
                            "radial-gradient(circle at 22% 0%, rgba(147, 197, 253, 0.24), transparent 55%), linear-gradient(145deg, #2B62B8 0%, #1F4D9C 52%, #17387A 100%)",
                          border: "1px solid rgba(191, 219, 254, 0.32)",
                          boxShadow:
                            "0 4px 14px -3px rgba(23, 56, 122, 0.18), 0 1px 4px rgba(23, 56, 122, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.24), inset 0 -1px 0 rgba(15, 23, 42, 0.16)",
                        }
                      : {
                          background: "linear-gradient(145deg, #FFFFFF 0%, #F7FAFE 100%)",
                          border: "1px solid rgba(203, 219, 238, 0.78)",
                          boxShadow:
                            "0 3px 10px -2px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
                        }
                }
              >
                {isCurrent && (
                  <div className="absolute top-3 right-3">
                    <span
                      className={cn(
                        "inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-[0.01em]",
                        isExpired
                          ? "bg-red-100 text-red-700 border border-red-200"
                          : "text-[#5C3A06]"
                      )}
                      style={
                        !isExpired
                          ? {
                              background: "linear-gradient(135deg, #F8DC88 0%, #EAC054 55%, #D9A736 100%)",
                              border: "1px solid rgba(255, 244, 206, 0.55)",
                              boxShadow: "0 1.5px 4px rgba(15, 23, 42, 0.16)",
                            }
                          : undefined
                      }
                    >
                      {isExpired ? "Plano Expirado" : "Plano Atual"}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-lg leading-none select-none"
                      style={{ filter: "drop-shadow(0 1.5px 2px rgba(37, 99, 235, 0.20))" }}
                    >
                      💎
                    </span>
                    <h3 className={cn("text-[15.5px] font-bold tracking-[-0.02em]", isHighlighted ? "text-white" : isExpired ? "text-red-700" : "text-[#1D5CC2]")}>
                      Premium {isExpired ? "Expirado" : ""}
                    </h3>
                  </div>

                  {/* TOGGLE MENSAL / ANUAL */}
                  {!isHighlighted && (
                    <ToggleGroup
                      type="single"
                      value={premiumPeriod}
                      onValueChange={(v) => v && setPremiumPeriod(v as "monthly" | "yearly")}
                      className="flex items-center justify-between p-[3px] rounded-full transition-all h-8 w-[132px] border border-[#D4E2F3] bg-[#F1F6FC]/90"
                      style={{
                        boxShadow: "inset 0 1.5px 2.5px rgba(30, 58, 110, 0.05), 0 1px 0 rgba(255, 255, 255, 0.9)",
                      }}
                    >
                      <ToggleGroupItem
                        value="monthly"
                        className="rounded-full flex-1 text-[11px] font-semibold tracking-[-0.01em] h-6 transition-all bg-transparent text-[#5B6E87] hover:text-[#1E293B] hover:bg-white/60 data-[state=on]:text-white"
                        style={
                          premiumPeriod === "monthly"
                            ? {
                                background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)",
                                boxShadow:
                                  "0 2px 5px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
                              }
                            : undefined
                        }
                      >
                        Mensal
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="yearly"
                        className="rounded-full flex-1 text-[11px] font-semibold tracking-[-0.01em] h-6 transition-all bg-transparent text-[#5B6E87] hover:text-[#1E293B] hover:bg-white/60 data-[state=on]:text-white"
                        style={
                          premiumPeriod === "yearly"
                            ? {
                                background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)",
                                boxShadow:
                                  "0 2px 5px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
                              }
                            : undefined
                        }
                      >
                        Anual
                      </ToggleGroupItem>
                    </ToggleGroup>
                  )}
                </div>
                
                <p className={cn("text-[12px] font-medium mb-1 pr-4 leading-tight tracking-[-0.005em]", 
                  isHighlighted ? "text-white/85" : "text-[#64748B]"
                )}>
                  {plan.description || (displayedPeriod === "yearly" ? "Acesso completo por 1 ano." : "Acesso completo por 1 mês.")}
                </p>

                <div className="mt-auto flex items-end justify-between pt-1">
                  <div className="flex flex-col gap-0.5">
                    <span
                      className={cn(
                        "text-[11px] font-semibold px-2 h-[22px] rounded-full border inline-flex items-center w-fit transition-opacity tracking-[-0.01em]",
                        (!isHighlighted && displayedPeriod === "yearly" && savingsValue > 0)
                          ? "visible opacity-100"
                          : "invisible opacity-0",
                        isHighlighted
                          ? "bg-emerald-400/20 text-emerald-200 border-emerald-400/30"
                          : "bg-emerald-50/90 text-[#15804D] border-emerald-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
                      )}
                      style={{
                        fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
                        fontVariantNumeric: "proportional-nums",
                      }}
                    >
                      ↓ {formatPrice(savingsValue)}
                    </span>
                    
                    <span
                      className={cn("font-bold flex items-baseline gap-0.5", isHighlighted ? "text-white" : "text-[#1E293B]")}
                      style={{
                        fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
                        fontVariantNumeric: "proportional-nums",
                      }}
                    >
                      <span className="text-[13.5px] font-semibold opacity-75">R$</span>
                      <span className="text-[22px] tracking-[-0.03em]">{formatPrice(plan.price)}</span>
                      <span className="text-[11px] font-medium opacity-70 ml-0.5">
                        /{displayedPeriod === "yearly" ? "ano" : "mês"}
                      </span>
                    </span>
                  </div>
                  
                  {isHighlighted ? (
                    <div className="flex items-center justify-end gap-1.5 text-[#6EE7B7] font-semibold text-[11.5px] h-9 px-1">
                      <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={3} />
                      <span className="leading-none whitespace-nowrap">
                        Acesso Premium ativo
                      </span>
                    </div>
                  ) : (
                    <Button 
                      onClick={() => handleSelectPlan(plan)}
                      disabled={(isCurrent && !isExpired) || isInferior || isBlocked || loadingPlan === plan.code}
                      className={cn(
                        "h-9 px-4 rounded-[10px] font-semibold tracking-[-0.01em] transition-all text-[13.5px]",
                        (isCurrent && !isExpired) || isInferior || isBlocked
                          ? "bg-[#EEF3F9] text-[#64748B] hover:bg-[#EEF3F9] cursor-default shadow-none border border-[#DCE5F0]"
                          : "text-white border-none hover:-translate-y-[0.5px] active:scale-[0.98]"
                      )}
                      style={
                        !((isCurrent && !isExpired) || isInferior || isBlocked)
                          ? {
                              background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)",
                              boxShadow:
                                "0 3px 10px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
                            }
                          : undefined
                      }
                    >
                      {loadingPlan === plan.code ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                          Preparando...
                        </>
                      ) : isCurrent 
                        ? (isExpired ? "Renovar Premium" : "Em uso") 
                        : "Assinar Premium"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 3. CARD VITALÍCIO */}
          {(() => {
            const plan = lifetimePlan;
            const isCurrent = isLifetimeUser;
            const isExpired = subscriptionStatus === "expired" && isCurrent;
            const isHighlighted = isCurrent && !isExpired;

            return (
              <div
                key={plan.code}
                className={cn(
                  "relative flex flex-col px-4 py-3 rounded-[16px] transition-all min-h-[124px] animate-in fade-in slide-in-from-bottom-1 duration-200 ease-out delay-150 fill-mode-backwards",
                  isBlocked && !isCurrent ? "opacity-[0.96] cursor-default" : ""
                )}
                style={
                  isHighlighted
                    ? {
                        background:
                          "radial-gradient(circle at 22% 0%, rgba(147, 197, 253, 0.24), transparent 55%), linear-gradient(145deg, #2B62B8 0%, #1F4D9C 52%, #17387A 100%)",
                        border: "1px solid rgba(191, 219, 254, 0.32)",
                        boxShadow:
                          "0 4px 14px -3px rgba(23, 56, 122, 0.18), 0 1px 4px rgba(23, 56, 122, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.24), inset 0 -1px 0 rgba(15, 23, 42, 0.16)",
                      }
                    : {
                        background: "linear-gradient(145deg, #FFFFFF 0%, #F7FAFE 100%)",
                        border: "1px solid rgba(203, 219, 238, 0.78)",
                        boxShadow:
                          "0 3px 10px -2px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
                      }
                }
              >
                {isCurrent && (
                  <div className="absolute top-3 right-3">
                    <span
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold text-[#5C3A06] tracking-[0.01em]"
                      style={{
                        background: "linear-gradient(135deg, #F8DC88 0%, #EAC054 55%, #D9A736 100%)",
                        border: "1px solid rgba(255, 244, 206, 0.55)",
                        boxShadow: "0 1.5px 4px rgba(15, 23, 42, 0.16)",
                      }}
                    >
                      Plano Atual
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2 mb-0.5">
                  <span
                    className="text-lg flex items-center leading-none select-none"
                    style={{
                      filter: isHighlighted
                        ? "brightness(1.06) saturate(1.08) drop-shadow(0 1px 2px rgba(255, 214, 90, 0.24))"
                        : "drop-shadow(0 1.5px 2px rgba(15, 23, 42, 0.22))",
                    }}
                  >
                    👑
                  </span>
                  <h3
                    className={cn(
                      "text-[15.5px] tracking-[-0.02em] flex items-center antialiased",
                      isHighlighted ? "text-[#FFD65A] font-extrabold" : "text-[#1E3A8A] font-bold"
                    )}
                    style={
                      isHighlighted
                        ? {
                            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                            textShadow: "0 0 6px rgba(255, 214, 90, 0.24)",
                          }
                        : undefined
                    }
                  >
                    Vitalício
                  </h3>
                  {!isCurrent && !isBlocked && (
                    <span className="ml-1 inline-flex items-center px-2 py-0.5 rounded-[6px] text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80 shadow-[0_1px_2px_rgba(245,158,11,0.06)] leading-none h-[22px]">
                      ⭐ Recomendado
                    </span>
                  )}
                </div>
                
                <p className={cn("mb-1.5 pr-16 text-[12px] font-medium leading-snug tracking-[-0.005em]", 
                  isHighlighted ? "text-blue-100/90" : "text-[#64748B]"
                )}>
                  {plan.description || "Pagamento único com acesso permanente."}
                </p>
                
                <div className="flex items-center justify-between mt-auto">
                  <span
                    className={cn("font-bold flex items-baseline gap-0.5", isHighlighted ? "text-white" : "text-[#1E293B]")}
                    style={{
                      fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif",
                      fontVariantNumeric: "proportional-nums",
                    }}
                  >
                    <span className="text-[13.5px] font-semibold opacity-80">R$</span>
                    <span className="text-[22px] tracking-[-0.03em]">{formatPrice(plan.price)}</span>
                  </span>
                  
                  {isHighlighted ? (
                    <div className="flex items-center justify-end gap-1.5 text-[#6EE7B7] font-semibold text-[11.5px] h-8 px-1">
                      <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={3} />
                      <span className="leading-none whitespace-nowrap">
                        Acesso vitalício ativo
                      </span>
                    </div>
                  ) : (
                    <Button 
                      onClick={() => handleSelectPlan(plan)}
                      disabled={isCurrent || isBlocked || loadingPlan === plan.code}
                      className={cn(
                        "h-9 px-4 rounded-[10px] font-semibold tracking-[-0.01em] transition-all text-[13.5px]",
                        isCurrent || isBlocked
                          ? "bg-[#EEF3F9] text-[#64748B] hover:bg-[#EEF3F9] cursor-default shadow-none border border-[#DCE5F0]"
                          : "text-white border-none hover:-translate-y-[0.5px] active:scale-[0.98]"
                      )}
                      style={
                        !(isCurrent || isBlocked)
                          ? {
                              background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)",
                              boxShadow:
                                "0 3px 10px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
                            }
                          : undefined
                      }
                    >
                      {loadingPlan === plan.code ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                          Preparando...
                        </>
                      ) : isCurrent ? "Em uso" : "Comprar Vitalício"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
        
        <div className="mt-0.5 pt-2.5 border-t border-[#DCE7F5]/80 flex flex-col items-center pb-0">
          <div className="flex items-center justify-center gap-1 flex-wrap text-center">
            <span className="text-[11.5px] text-[#64748B] font-medium tracking-[-0.005em]">
              Obrigado por apoiar o desenvolvimento do
            </span>
            <div className="flex items-center gap-1">
              <img src="/icons/logo.png" alt="Logo" className="w-3.5 h-3.5 object-contain opacity-95" />
              <span
                className="font-bold text-[12.5px] tracking-[-0.015em] text-[#1675CC]"
                style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
              >
                <span className="app-brand-title">Minhas Finança</span><span className="app-brand-dollar font-semibold">$</span>
              </span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}


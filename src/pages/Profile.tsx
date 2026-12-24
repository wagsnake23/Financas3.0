import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import { ProfileAccountForm } from "@/components/profile/ProfileAccountForm";
import { ProfilePasswordModal } from "@/components/profile/ProfilePasswordModal";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import { CreditCard, Sparkles, Gem, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import DynamicIcon from "@/components/DynamicIcon";
import { cn } from "@/lib/utils";
import { Footer } from "@/components/Footer";
import { toast } from "sonner";

export default function Profile() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const navigate = useNavigate();

  const { data: profile, isLoading } = useProfile(user?.id);

  const [isRefreshing, setIsRefreshing] = useState(false);

  const hardRefreshPWA = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    const toastId = toast.loading("Atualizando sistema...");
    setTimeout(() => {
      toast.loading("Limpando cache e reiniciando, aguarde...", { id: toastId });
    }, 1500);
    
    try {
      await Promise.all([
        (async () => {
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(key => caches.delete(key)));
          }
        })(),
        (async () => {
          if ('serviceWorker' in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations();
            await Promise.all(registrations.map(reg => reg.unregister()));
          }
        })(),
        (async () => {
          if ('indexedDB' in window && typeof indexedDB.databases === 'function') {
            try {
              const dbs = await indexedDB.databases();
              await Promise.all(
                dbs.map(
                  db =>
                    new Promise<void>(resolve => {
                      if (db.name) {
                        const req = indexedDB.deleteDatabase(db.name);
                        req.onsuccess = () => resolve();
                        req.onerror = () => resolve();
                        req.onblocked = () => resolve();
                      } else {
                        resolve();
                      }
                    })
                )
              );
            } catch (e) {
              console.warn("indexedDB.databases() falhou", e);
            }
          }
        })()
      ]);
      
      window.location.href = window.location.origin + window.location.pathname + '?t=' + Date.now();
    } catch (error) {
      console.error("Erro ao realizar hard refresh:", error);
      window.location.reload();
      setIsRefreshing(false);
    }
  };



  const sub = profile?.subscriptions;
  const type = sub?.subscription_type || 'trial';
  const isExpired = profile?.isExpired;
  const hasActiveSub = profile?.hasActiveSubscription;
  const expiresAt = sub?.expires_at ? new Intl.DateTimeFormat("pt-BR").format(new Date(sub.expires_at)) : "";
  const trialDaysRemaining = sub?.expires_at
    ? Math.max(0, Math.ceil((new Date(sub.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  const getSubscriptionDisplay = () => {
    // 1. Conta Bloqueada
    if (sub?.subscription_status === 'blocked') {
      return {
        key: 'blocked',
        cardStyle: {
          background:
            "radial-gradient(ellipse at 50% 0%, rgba(244, 63, 94, 0.11) 0%, rgba(255, 241, 242, 0.45) 45%, transparent 72%), linear-gradient(180deg, #FFFFFF 0%, #FFF8F9 55%, #FEF2F3 100%)",
          border: "1px solid rgba(244, 63, 94, 0.22)",
          boxShadow:
            "0 10px 28px -8px rgba(244, 63, 94, 0.10), 0 2px 8px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        },
        badgeStyle: {
          background: "linear-gradient(135deg, #FFF1F2 0%, #FFE4E7 100%)",
          border: "1px solid rgba(225, 29, 72, 0.22)",
          boxShadow: "0 2px 6px -2px rgba(225, 29, 72, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
          color: "#BE123C",
        },
        medallionStyle: {
          background: "linear-gradient(145deg, #FDA4AF 0%, #E11D48 100%)",
          boxShadow: "0 6px 18px -4px rgba(225, 29, 72, 0.26), inset 0 1px 1px rgba(255, 255, 255, 0.55)",
        },
        avatarButtonStyle: {
          background: "linear-gradient(180deg, #FB7185 0%, #E11D48 100%)",
          border: "2px solid #FFFFFF",
          boxShadow: "0 3px 8px rgba(225, 29, 72, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.32)",
        },
        icon: "🔴",
        title: "Conta Bloqueada",
        subtitle: "Nenhum recurso disponível",
        subIcon: "❌",
        subColor: "#BE123C",
        decorType: "alert"
      };
    }

    // 2. Assinaturas Ativas
    if (hasActiveSub) {
      if (type.includes('lifetime')) {
        return {
          key: 'lifetime',
          cardStyle: {
            background:
              "radial-gradient(ellipse at 50% 0%, rgba(245, 198, 92, 0.15) 0%, rgba(255, 250, 238, 0.45) 45%, transparent 72%), linear-gradient(180deg, #FFFEFA 0%, #FDFBF5 55%, #FAF6EC 100%)",
            border: "1px solid rgba(217, 167, 54, 0.28)",
            boxShadow:
              "0 10px 28px -8px rgba(161, 114, 24, 0.12), 0 2px 8px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
          },
          badgeStyle: {
            background:
              "linear-gradient(90deg, rgba(245, 206, 108, 0) 0%, rgba(245, 206, 108, 0.13) 20%, rgba(249, 221, 146, 0.22) 50%, rgba(245, 206, 108, 0.13) 80%, rgba(245, 206, 108, 0) 100%)",
            boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.55)",
            color: "#784E0E",
          },
          bandLineStyle: {
            background:
              "linear-gradient(90deg, transparent 0%, rgba(202, 150, 42, 0.24) 50%, transparent 100%)",
          },
          badgeSubtitleColor: "#9B6F23",
          integrateSubtitle: true,
          medallionStyle: {
            background: "linear-gradient(145deg, #F6DC8C 0%, #E2B347 52%, #C99124 100%)",
            boxShadow: "0 6px 18px -4px rgba(196, 142, 32, 0.30), inset 0 1px 1px rgba(255, 255, 255, 0.65)",
          },
          avatarButtonStyle: {
            background: "linear-gradient(180deg, #F0C451 0%, #CA8A18 100%)",
            border: "2px solid #FFFFFF",
            boxShadow: "0 3px 8px rgba(180, 128, 22, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.40)",
          },
          icon: "👑",
          title: "Membro Vitalício",
          subtitle: "Acesso permanente",
          subIcon: "✨",
          subColor: "#A16B12",
          decorType: "vitalicio"
        };
      }

      if (type.includes('temp') || type.includes('por_tempo') || sub?.is_temporary) {
        return {
          key: 'premium_temp',
          cardStyle: {
            background:
              "radial-gradient(ellipse at 50% 0%, rgba(14, 165, 233, 0.13) 0%, rgba(240, 249, 255, 0.45) 45%, transparent 72%), linear-gradient(180deg, #FFFFFF 0%, #F5FBFF 55%, #ECF7FE 100%)",
            border: "1px solid rgba(14, 165, 233, 0.22)",
            boxShadow:
              "0 10px 28px -8px rgba(14, 165, 233, 0.10), 0 2px 8px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
          },
          badgeStyle: {
            background:
              "linear-gradient(90deg, rgba(14, 165, 233, 0) 0%, rgba(14, 165, 233, 0.08) 20%, rgba(125, 211, 252, 0.17) 50%, rgba(14, 165, 233, 0.08) 80%, rgba(14, 165, 233, 0) 100%)",
            boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.65)",
            color: "#0369A1",
          },
          bandLineStyle: {
            background:
              "linear-gradient(90deg, transparent 0%, rgba(2, 132, 199, 0.20) 50%, transparent 100%)",
          },
          badgeSubtitleColor: "#3382AD",
          integrateSubtitle: true,
          medallionStyle: {
            background: "linear-gradient(145deg, #7DD3FC 0%, #0284C7 100%)",
            boxShadow: "0 6px 18px -4px rgba(2, 132, 199, 0.26), inset 0 1px 1px rgba(255, 255, 255, 0.60)",
          },
          avatarButtonStyle: {
            background: "linear-gradient(180deg, #38BDF8 0%, #0284C7 100%)",
            border: "2px solid #FFFFFF",
            boxShadow: "0 3px 8px rgba(2, 132, 199, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.35)",
          },
          icon: "💎",
          title: "Premium",
          subtitle: expiresAt ? `Expira em ${expiresAt}` : "Assinatura ativa",
          subIcon: "📅",
          subColor: "#0369A1",
          decorType: "premium_temp"
        };
      }

      if (type.includes('premium')) {
        return {
          key: 'premium',
          cardStyle: {
            background:
              "radial-gradient(ellipse at 50% 0%, rgba(59, 130, 246, 0.13) 0%, rgba(239, 246, 255, 0.45) 45%, transparent 72%), linear-gradient(180deg, #FFFFFF 0%, #F7FAFF 55%, #EFF5FE 100%)",
            border: "1px solid rgba(59, 130, 246, 0.22)",
            boxShadow:
              "0 10px 28px -8px rgba(37, 99, 235, 0.10), 0 2px 8px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
          },
          badgeStyle: {
            background:
              "linear-gradient(90deg, rgba(59, 130, 246, 0) 0%, rgba(59, 130, 246, 0.08) 20%, rgba(147, 197, 253, 0.17) 50%, rgba(59, 130, 246, 0.08) 80%, rgba(59, 130, 246, 0) 100%)",
            boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.65)",
            color: "#1E4EBA",
          },
          bandLineStyle: {
            background:
              "linear-gradient(90deg, transparent 0%, rgba(37, 99, 235, 0.20) 50%, transparent 100%)",
          },
          badgeSubtitleColor: "#4B74B8",
          integrateSubtitle: true,
          medallionStyle: {
            background: "linear-gradient(145deg, #60A5FA 0%, #2563EB 100%)",
            boxShadow: "0 6px 18px -4px rgba(37, 99, 235, 0.28), inset 0 1px 1px rgba(255, 255, 255, 0.60)",
          },
          avatarButtonStyle: {
            background: "linear-gradient(180deg, #3B82F6 0%, #1D4ED8 100%)",
            border: "2px solid #FFFFFF",
            boxShadow: "0 3px 8px rgba(37, 99, 235, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.35)",
          },
          icon: "💎",
          title: "Premium",
          subtitle: expiresAt ? `Válido até ${expiresAt}` : "Assinatura ativa",
          subIcon: "📅",
          subColor: "#1E56C5",
          decorType: "premium"
        };
      }
    }

    // 3. Expirado
    if (type.includes('premium') || type.includes('lifetime')) {
      if (isExpired) {
        return {
          key: 'premium_expired',
          cardStyle: {
            background:
              "radial-gradient(ellipse at 50% 0%, rgba(244, 63, 94, 0.11) 0%, rgba(255, 241, 242, 0.45) 45%, transparent 72%), linear-gradient(180deg, #FFFFFF 0%, #FFF8F9 55%, #FEF2F3 100%)",
            border: "1px solid rgba(244, 63, 94, 0.22)",
            boxShadow:
              "0 10px 28px -8px rgba(244, 63, 94, 0.10), 0 2px 8px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
          },
          badgeStyle: {
            background: "linear-gradient(135deg, #FFF1F2 0%, #FFE4E7 100%)",
            border: "1px solid rgba(225, 29, 72, 0.22)",
            boxShadow: "0 2px 6px -2px rgba(225, 29, 72, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
            color: "#BE123C",
          },
          medallionStyle: {
            background: "linear-gradient(145deg, #FDA4AF 0%, #E11D48 100%)",
            boxShadow: "0 6px 18px -4px rgba(225, 29, 72, 0.26), inset 0 1px 1px rgba(255, 255, 255, 0.55)",
          },
          avatarButtonStyle: {
            background: "linear-gradient(180deg, #FB7185 0%, #E11D48 100%)",
            border: "2px solid #FFFFFF",
            boxShadow: "0 3px 8px rgba(225, 29, 72, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.32)",
          },
          icon: "💎",
          title: "Assinatura Expirada",
          subtitle: expiresAt ? `Expirou em ${expiresAt}` : "Assinatura encerrada",
          subIcon: "❌",
          subColor: "#BE123C",
          decorType: "alert"
        };
      }
    }

    if (isExpired) {
      return {
        key: 'trial_expired',
        cardStyle: {
          background:
            "radial-gradient(ellipse at 50% 0%, rgba(244, 63, 94, 0.11) 0%, rgba(255, 241, 242, 0.45) 45%, transparent 72%), linear-gradient(180deg, #FFFFFF 0%, #FFF8F9 55%, #FEF2F3 100%)",
          border: "1px solid rgba(244, 63, 94, 0.22)",
          boxShadow:
            "0 10px 28px -8px rgba(244, 63, 94, 0.10), 0 2px 8px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        },
        badgeStyle: {
          background: "linear-gradient(135deg, #FFF1F2 0%, #FFE4E7 100%)",
          border: "1px solid rgba(225, 29, 72, 0.22)",
          boxShadow: "0 2px 6px -2px rgba(225, 29, 72, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
          color: "#BE123C",
        },
        medallionStyle: {
          background: "linear-gradient(145deg, #FDA4AF 0%, #E11D48 100%)",
          boxShadow: "0 6px 18px -4px rgba(225, 29, 72, 0.26), inset 0 1px 1px rgba(255, 255, 255, 0.55)",
        },
        avatarButtonStyle: {
          background: "linear-gradient(180deg, #FB7185 0%, #E11D48 100%)",
          border: "2px solid #FFFFFF",
          boxShadow: "0 3px 8px rgba(225, 29, 72, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.32)",
        },
        icon: "🧪",
        title: "Trial Expirado",
        subtitle: expiresAt ? `Expirou em ${expiresAt}` : "Avaliação encerrada",
        subIcon: "❌",
        subColor: "#BE123C",
        decorType: "alert"
      };
    }

    // 4. Default: Trial (Menta)
    return {
      key: 'trial',
      cardStyle: {
        background:
          "radial-gradient(ellipse at 50% 0%, rgba(16, 185, 129, 0.13) 0%, rgba(236, 253, 245, 0.45) 45%, transparent 72%), linear-gradient(180deg, #FFFFFF 0%, #F5FDF9 55%, #ECF9F2 100%)",
        border: "1px solid rgba(16, 185, 129, 0.22)",
        boxShadow:
          "0 10px 28px -8px rgba(16, 185, 129, 0.10), 0 2px 8px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      },
      badgeStyle: {
        background:
          "linear-gradient(90deg, rgba(16, 185, 129, 0) 0%, rgba(16, 185, 129, 0.08) 20%, rgba(110, 231, 183, 0.17) 50%, rgba(16, 185, 129, 0.08) 80%, rgba(16, 185, 129, 0) 100%)",
        boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.65)",
        color: "#066E4F",
      },
      bandLineStyle: {
        background:
          "linear-gradient(90deg, transparent 0%, rgba(16, 185, 129, 0.22) 50%, transparent 100%)",
      },
      badgeSubtitleColor: "#2B8A6B",
      integrateSubtitle: true,
      medallionStyle: {
        background: "linear-gradient(145deg, #6EE7B7 0%, #10B981 100%)",
        boxShadow: "0 6px 18px -4px rgba(16, 185, 129, 0.26), inset 0 1px 1px rgba(255, 255, 255, 0.60)",
      },
      avatarButtonStyle: {
        background: "linear-gradient(180deg, #34D399 0%, #059669 100%)",
        border: "2px solid #FFFFFF",
        boxShadow: "0 3px 8px rgba(16, 185, 129, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.35)",
      },
      icon: "🧪",
      title: "Trial",
      subtitle:
        trialDaysRemaining !== null && trialDaysRemaining > 0
          ? `${trialDaysRemaining} ${trialDaysRemaining === 1 ? "dia restante" : "dias restantes"}`
          : expiresAt
            ? `Expira em ${expiresAt}`
            : "30 dias de avaliação",
      subIcon: "📅",
      subColor: "#15804D",
      decorType: "trial"
    };
  };

  const subDisplay = getSubscriptionDisplay();

  return (
    <div
      className={cn(
        "flex flex-col min-h-[100dvh] relative global-bg md:pt-[72px]"
      )}
    >
      {isMobile && (
          <div
              className="absolute inset-0 z-10 pointer-events-none"
              style={{
                  background: "var(--app-background-mobile)"
              }}
          />
      )}
      {/* HEADER PREMIUM — FINTECH STYLE (DESKTOP) */}
      {!isMobile && (
        <div className="relative h-[220px] w-full overflow-hidden bg-transparent">
          <div className="container-app relative z-10 pt-12 md:pt-[72px] flex justify-between items-start">
            <div>
              <div className="flex items-start gap-3">
                <div
                  className="btn-3d btn-3d-icon p-2 rounded-xl flex items-center justify-center border-none cursor-default h-auto w-auto mt-1"
                  style={{ "--cor-topo": "#FFFFFF", "--cor-base": "#F1F5F9" } as any}
                >
                  <span className="text-xl leading-none select-none">👤</span>
                </div>
                <div className="flex flex-col">
                  <h1 className="text-2xl font-extrabold text-[#1e3a8a] tracking-[0.5px] -mt-0.5" style={{ fontFamily: "'Inter', sans-serif" }}>
                    Meu Perfil
                  </h1>
                  <p className="text-sm font-bold text-slate-500 -mt-0.5 tracking-wider opacity-80">
                    Gerencie suas informações e configurações da conta
                  </p>
                </div>
              </div>
            </div>


            <Button
              onClick={hardRefreshPWA}
              disabled={isRefreshing}
              className="btn-3d h-9 w-9 p-0 rounded-xl flex items-center justify-center shadow-sm border-none transition-all active:scale-95 !text-[#1E6BCE] bg-white hover:bg-white/90 disabled:opacity-70"
              style={{ "--cor-topo": "#FFFFFF", "--cor-base": "#F1F5F9" } as any}
              title="Atualizar Aplicação"
            >
              <DynamicIcon name="RefreshCw" className={cn("w-4 h-4 !text-[#1E6BCE]", isRefreshing && "animate-spin")} strokeWidth={2.5} />
            </Button>
          </div>
        </div>
      )}

      <main
        className={cn(
          "container-app relative z-20 space-y-6 flex-grow",
          isMobile ? "pt-[calc(4rem+env(safe-area-inset-top))] pb-0" : "-mt-14 pb-[40px]"
        )}
      >
        {isMobile && (
          <div
            className="mb-6 md:mb-8 flex justify-between items-start w-full antialiased"
            style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
          >
            <div className="flex gap-2 items-start">
              <span className="text-[26px] leading-none pt-1">{profile?.avatar || "👽"}</span>
              <div>
                <h1 className="text-[22px] font-bold text-[#2447A5] tracking-[-0.02em] leading-tight">
                  Meu Perfil
                </h1>
                <p className="text-[#64748B] font-medium text-[13px] leading-snug mt-[2px]">
                  Gerencie suas informações da conta.
                </p>
              </div>
            </div>
            <button
              onClick={hardRefreshPWA}
              disabled={isRefreshing}
              className="text-slate-400 hover:text-blue-500 transition-colors p-2 rounded-full hover:bg-slate-100 mt-1 -translate-y-[10px] disabled:opacity-50"
              title="Atualizar Aplicação"
            >
              <DynamicIcon name="RefreshCw" className={cn("w-5 h-5", isRefreshing && "animate-spin text-blue-500")} />
            </button>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-8 items-start md:items-stretch">
          {/* Card Esquerdo - Avatar e Infos Rápidas */}
          <div
            className="w-full md:w-[calc(40%-130px)] -mt-1 md:mt-0 rounded-[25px] p-5 md:p-8 flex flex-col items-center relative overflow-hidden antialiased"
            style={{
              ...subDisplay.cardStyle,
              backgroundClip: "padding-box",
              fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            }}
          >
            {/* Elementos Decorativos sutis */}
            {subDisplay.decorType === "trial" && (
              <>
                <Sparkles className="w-4 h-4 text-emerald-400/35 absolute top-5 right-6 pointer-events-none z-0" />
                <Sparkles className="w-3.5 h-3.5 text-emerald-400/25 absolute top-8 left-7 pointer-events-none z-0" />
              </>
            )}
            {subDisplay.decorType === "premium" && (
              <Gem className="w-6 h-6 text-blue-400/30 absolute top-5 right-6 pointer-events-none z-0" />
            )}
            {subDisplay.decorType === "premium_temp" && (
              <Gem className="w-6 h-6 text-sky-400/25 absolute top-5 right-6 pointer-events-none z-0" />
            )}
            {subDisplay.decorType === "vitalicio" && (
              <>
                <Sparkles className="w-4 h-4 text-amber-500/45 absolute top-5 right-6 pointer-events-none z-0" />
                <Sparkles className="w-3 h-3 text-amber-500/35 absolute top-8 left-7 pointer-events-none z-0" />
              </>
            )}
            {subDisplay.decorType === "alert" && (
              <AlertCircle className="w-5 h-5 text-rose-400/35 absolute top-5 right-6 pointer-events-none z-0" />
            )}

            <ProfileAvatar 
              userId={user!.id} 
              currentAvatarEmoji={profile?.avatar} 
              medallionStyle={subDisplay.medallionStyle}
              avatarButtonStyle={subDisplay.avatarButtonStyle}
              decorType={subDisplay.decorType}
            />

            <h2
              className={cn(
                "text-[#1E293B] tracking-[-0.02em] text-center relative z-10 leading-tight",
                subDisplay.decorType === "vitalicio" ? "mt-3 text-xl md:text-[22px] font-bold" : "mt-4 text-[22px] font-bold"
              )}
              style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
            >
              {profile?.nome || "Usuário"}
            </h2>
            <p
              className={cn(
                "text-[#64748B] text-center relative z-10 mt-1 tracking-[-0.005em]",
                subDisplay.integrateSubtitle
                  ? "font-medium text-[13px] md:text-[14px] mb-3.5 md:mb-4"
                  : subDisplay.decorType === "vitalicio"
                    ? "font-medium text-[13px] md:text-[14px] mb-5"
                    : "font-medium text-[14px] mb-7"
              )}
            >
              {user?.email}
            </p>

            <div className="w-full flex flex-col gap-4 md:gap-6 mb-3.5 relative z-10">
              <div className="w-full flex flex-col items-center justify-center gap-2">
                {subDisplay.integrateSubtitle ? (
                  <div className="w-full flex flex-col items-center select-none cursor-default">
                    <div className="w-full h-px" style={subDisplay.bandLineStyle} />
                    <div
                      className="w-full flex flex-col items-center justify-center gap-[3px] py-2.5 px-3 text-center"
                      style={subDisplay.badgeStyle}
                    >
                      <span className="flex items-center justify-center gap-1.5 text-[14.5px] font-bold tracking-[-0.015em] leading-[1.2]">
                        <span
                          className="text-[15.5px] leading-none select-none"
                          style={{ filter: "drop-shadow(0 1px 1px rgba(15, 23, 42, 0.10))" }}
                        >
                          {subDisplay.icon}
                        </span>
                        <span>{subDisplay.title}</span>
                      </span>
                      {subDisplay.subtitle && (
                        <span
                          className="text-[11.5px] font-medium tracking-[0.005em] leading-[1.15]"
                          style={{ color: subDisplay.badgeSubtitleColor || subDisplay.subColor }}
                        >
                          {subDisplay.subtitle}
                        </span>
                      )}
                    </div>
                    <div className="w-full h-px" style={subDisplay.bandLineStyle} />
                  </div>
                ) : (
                  <>
                    <span
                      className="flex items-center justify-center gap-2 w-full h-12 rounded-[16px] text-[15.5px] font-bold tracking-[-0.015em] transition-all"
                      style={subDisplay.badgeStyle}
                    >
                      <span
                        className="text-[19px] leading-none select-none"
                        style={{ filter: "drop-shadow(0 1px 2px rgba(15, 23, 42, 0.14))" }}
                      >
                        {subDisplay.icon}
                      </span>
                      {subDisplay.title}
                    </span>
                    
                    {subDisplay.subtitle && (
                      <div
                        className="flex items-center justify-center gap-1.5"
                        style={{ color: subDisplay.subColor }}
                      >
                        <span className="text-[14px] leading-none select-none">{subDisplay.subIcon}</span>
                        <span className="text-[13px] font-semibold tracking-[-0.005em] leading-none">
                          {subDisplay.subtitle}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>
              
              <Button 
                onClick={() => window.dispatchEvent(new Event("open-subscription-modal"))}
                className="w-full rounded-[16px] text-white font-semibold text-[16px] tracking-[-0.01em] h-12 border-none transition-all hover:-translate-y-[1px] active:translate-y-[0.5px] active:scale-[0.99] antialiased"
                style={{
                  background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 55%, #1D58C8 100%)",
                  boxShadow:
                    "0 4px 12px -2px rgba(37, 99, 235, 0.28), 0 1px 2px rgba(29, 88, 200, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.30), inset 0 -1px 0 rgba(15, 23, 42, 0.12)",
                  fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                }}
              >
                {type.startsWith('premium') && isExpired ? (
                  <>
                    <span className="mr-2 text-lg leading-none">🔄</span>
                    Renovar Assinatura
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4 mr-2 text-white shrink-0" strokeWidth={2.3} />
                    Gerenciar Assinatura
                  </>
                )}
              </Button>
            </div>

            <div className="w-full flex flex-col relative z-10">
              <ProfilePasswordModal />
            </div>
          </div>

          {/* Card Direito - Formulário */}
          <div
            className="w-full md:w-[calc(60%+130px)] rounded-[25px] p-5 md:px-10 md:pt-8 md:pb-8 md:flex md:flex-col antialiased"
            style={{
              background:
                "radial-gradient(ellipse at 50% 0%, rgba(219, 234, 254, 0.24) 0%, rgba(248, 251, 255, 0.45) 45%, transparent 72%), linear-gradient(180deg, #FFFFFF 0%, #FCFDFE 60%, #F7FAFE 100%)",
              border: "1px solid rgba(203, 219, 240, 0.72)",
              boxShadow:
                "0 10px 28px -8px rgba(30, 58, 138, 0.08), 0 2px 8px rgba(15, 23, 42, 0.035), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
              fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            }}
          >
            <ProfileAccountForm profile={profile} user={user!} />
          </div>
        </div>
      </main>

      <Footer 
        isMobile={isMobile} 
        user={user} 
        className={cn(isMobile ? "relative w-full mt-2 mb-[env(safe-area-inset-bottom,16px)] pt-2 pb-2 z-20 !bg-transparent" : "mt-8")} 
      />
    </div>
  );
}


import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/useProfile";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card"; // Corrected line
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/contexts/ToastContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Tables } from "@/integrations/supabase/types";
import { TotalRevenueCard } from "@/components/TotalRevenueCard";
import { RevenueByTypeChart } from "@/components/RevenueByTypeChart";
import DynamicIcon from "@/components/DynamicIcon";
import { AppCategory } from "@/types/finance";
import { format, getDate, addMonths } from "date-fns";
import { useCategories, filterSelectableCategories } from "@/hooks/useCategories";
import { ptBR } from "date-fns/locale";
import { CalendarIcon, Save, Lock, ChevronDown } from "lucide-react";
import {
  cn,
  getBorderClass,
  formatInTimeZone,
  TARGET_TIMEZONE,
} from "@/lib/utils";

import { DatePickerModal } from "@/components/ui/DatePickerModal";
import { Footer } from "@/components/Footer";
import CurrencyBR from "@/components/ui/currency-br";
import { Plus } from "lucide-react";
import { AddSubcategoryModal } from "@/components/AddSubcategoryModal";
import { useMutation } from "@tanstack/react-query";

import { Database } from "@/integrations/supabase/types";
import { MonthlyRevenueBarChart } from "@/components/MonthlyRevenueBarChart";
import { RevenueStatusToggle } from "@/components/revenue-form/RevenueStatusToggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
type ReceitaStatus = Database["public"]["Enums"]["receita_status"];

const UNSELECTED_VALUE = "unselected";
const RECURRING_INSTALLMENTS_COUNT = 120;

export default function Receitas() {
  const { user } = useAuth();
  const { data: profile } = useProfile(user?.id);
  const isExpired = profile?.isExpired;
  const { showSuccessToast, showErrorToast } = useToast();
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const handleBlockedClick = (e: React.MouseEvent) => {
    e.preventDefault();
    showErrorToast("🔒 Sua assinatura expirou. Renove para voltar a editar seus dados.");
    setTimeout(() => {
      window.dispatchEvent(new Event("open-subscription-modal"));
    }, 2000);
  };

  const [tipoReceitaId, setTipoReceitaId] = useState(UNSELECTED_VALUE);
  const [valor, setValor] = useState<number | undefined>(undefined);
  const [data, setData] = useState<Date | undefined>(new Date());
  const [descricao, setDescricao] = useState("");
  const [status, setStatus] = useState<ReceitaStatus>("Pendente");
  const [loading, setLoading] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [validationErrors, setValidationErrors] = useState<
    Record<string, boolean>
  >({});
  const [isAddSubcategoryModalOpen, setIsAddSubcategoryModalOpen] = useState(false);
  const [isSubcategoryOpen, setIsSubcategoryOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const addCategoryMutation = useMutation({
    mutationFn: async (newCategory: Omit<AppCategory, "id" | "user_id" | "created_at">) => {
      if (!user?.id) throw new Error("User not authenticated.");
      const { tipo_tributacao, ...rest } = newCategory;
      const categoryToInsert = {
        ...rest,
        id: crypto.randomUUID(),
        user_id: user.id,
        forma_pagamento: null,
      };
      const { data, error } = await supabase
        .from("categorias")
        .insert(categoryToInsert)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      // Optimistically update the categories cache to include the new one immediately
      queryClient.setQueryData(["categories", user?.id], (old: AppCategory[] | undefined) => {
        return old ? [...old, data] : [data];
      });

      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
      showSuccessToast("Sucesso", "Subcategoria adicionada!");
      setTipoReceitaId(data.id);
      setIsAddSubcategoryModalOpen(false);
    },
    onError: (error: any) => {
      showErrorToast("Erro", error.message || "Erro ao adicionar subcategoria");
    },
  });

  const { data: revenues = [], isLoading: isLoadingRevenues } = useQuery<
    Tables<"receitas">[]
  >({
    queryKey: ["revenues", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("receitas")
        .select("*, status, is_recurring_master, recurrence_id, recurrence_day")
        .eq("user_id", user.id)
        .order("data", { ascending: false });
      if (error) throw error;
      return data.filter((r: any) => r.data !== '1900-01-01');
    },
    enabled: !!user,
  });

  const { data: rawCategories = [], isLoading: isLoadingCategories } = useCategories(user?.id);

  const fetchedCategories = useMemo(() => {
    let cryptoAdded = false;
    let poupancaAdded = false;
    return filterSelectableCategories(rawCategories)
      .filter(cat => {
        const lowerNome = cat.nome.toLowerCase();

        // Filtro de Aportes
        if (lowerNome.includes("aportes") || lowerNome.includes("entrada de capital")) return false;

        if (lowerNome.includes("ações") || lowerNome.includes("acoes")) {
          if (lowerNome.includes("dividendos") || lowerNome.includes("venda")) return false;
        }
        if (lowerNome.includes("criptomoedas") || lowerNome.includes("crypto") || lowerNome.includes("bitcoin")) {
          if (cryptoAdded) return false;
          cryptoAdded = true;
        }
        // Consolidação de Poupança
        if (lowerNome.includes("poupança") || lowerNome.includes("poupanca")) {
          if (poupancaAdded) return false;
          poupancaAdded = true;
        }

        // Novos filtros solicitados: remover subcategorias específicas
        const filterOut = [
          "juros sobre capital",
          "reembolsos",
          "tesouro",
          "rendimentos de fundos",
          "outros rendimentos",
          "dividendos",
          "receitas extras",
          "aluguel de imóveis",
          "criptomoedas"
        ];

        if (filterOut.some(term => lowerNome.includes(term))) return false;

        return true;
      })
      .map(cat => {
        if (cat.id === "familia_filhos") return { ...cat, nome: "Família" };
        const lowerNome = cat.nome.toLowerCase();
        if (lowerNome.includes("criptomoedas") || lowerNome.includes("crypto") || lowerNome.includes("bitcoin")) {
          return { ...cat, nome: "Criptomoedas" };
        }
        if (lowerNome.includes("poupança") || lowerNome.includes("poupanca")) {
          return { ...cat, nome: "Poupança" };
        }
        return cat;
      });
  }, [rawCategories]);

  const incomeSubcategories = useMemo(() => {
    return fetchedCategories
      .filter((cat) => cat.parent_id === "receitas_e_investimentos")
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [fetchedCategories]);

  const handleToggleChange = (value: string) => {
    setIsRecurring(value === "recorrente");
  };

  const handleSubmitOneOff = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const newErrors: Record<string, boolean> = {};
    let hasError = false;

    if (!user) {
      showErrorToast("Erro de Autenticação", "Usuário não autenticado.");
      setLoading(false);
      return;
    }

    if (valor === undefined || valor <= 0) {
      newErrors.valor = true;
      hasError = true;
    } else {
      newErrors.valor = false;
    }
    if (!data) {
      newErrors.data = true;
      hasError = true;
    } else {
      newErrors.data = false;
    }
    if (tipoReceitaId === UNSELECTED_VALUE) {
      newErrors.tipoReceitaId = true;
      hasError = true;
    } else {
      newErrors.tipoReceitaId = false;
    }

    setValidationErrors(newErrors);

    if (hasError) {
      showErrorToast("Validação", "Preencha todos os campos obrigatórios");
      setLoading(false);
      return;
    }

    const formattedDate = data
      ? formatInTimeZone(data, TARGET_TIMEZONE, "yyyy-MM-dd")
      : "";

    let masterRevenueId: string | null = null;

    try {
      if (isRecurring) {
        const recurrenceDay = getDate(data);
        const initialStatus: ReceitaStatus =
          status === "Recebida" ? "Recebida" : "Pendente";

        const { data: masterData, error: masterError } = await supabase
          .from("receitas")
          .insert({
            user_id: user?.id,
            tipo_receita_id:
              tipoReceitaId === UNSELECTED_VALUE ? null : tipoReceitaId,
            valor: valor as number,
            data: formattedDate,
            descricao,
            status: initialStatus,
            is_recurring_master: true,
            recurrence_day: recurrenceDay,
          })
          .select()
          .single();

        if (masterError) throw masterError;
        masterRevenueId = masterData.id;

        const { error: updateMasterError } = await supabase
          .from("receitas")
          .update({ recurrence_id: masterRevenueId })
          .eq("id", masterRevenueId);

        if (updateMasterError) throw updateMasterError;

        const { error: rpcError } = await supabase.rpc(
          "generate_recurring_entries",
          {
            p_user_id: user?.id,
            p_transaction_type: "income",
            p_master_id: masterRevenueId,
            p_first_occurrence_date: formattedDate,
            p_monthly_amount: valor as number,
            p_category_id:
              tipoReceitaId === UNSELECTED_VALUE ? null : tipoReceitaId,
            p_description: descricao,
            p_status: "Pendente",
            p_recurrence_day: recurrenceDay,
            p_total_installments: RECURRING_INSTALLMENTS_COUNT,
            p_forma_pagamento: null,
            p_cartao_id: null,
            p_tipo_pagamento: null,
          }
        );

        if (rpcError) throw rpcError;

        if (initialStatus === "Recebida") {
          const { error: statusUpdateError } = await supabase
            .from("receitas")
            .update({ status: "Recebida" })
            .eq("id", masterRevenueId)
            .eq("user_id", user.id);

          if (statusUpdateError) throw statusUpdateError;
        }
      } else {
        const newRevenueData = {
          user_id: user?.id,
          tipo_receita_id:
            tipoReceitaId === UNSELECTED_VALUE ? null : tipoReceitaId,
          valor: valor as number,
          data: formattedDate,
          descricao,
          status,
          is_recurring_master: false,
          recurrence_id: null,
          recurrence_day: null,
        };

        const { error } = await supabase
          .from("receitas")
          .insert(newRevenueData);
        if (error) throw error;
      }

      showSuccessToast("Sucesso", "Receita adicionada com sucesso!");
      setTipoReceitaId(UNSELECTED_VALUE);
      setValor(undefined);
      setData(new Date());
      setDescricao("");
      setStatus("Pendente");
      setIsRecurring(false);
      setValidationErrors({});
      queryClient.invalidateQueries({ queryKey: ["revenues", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["allRevenues", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["globalReceivedIncome", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["pending-receipts-notifications", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["recentReceivedRevenues", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["receitas-mes", user?.id] });
    } catch (error: any) {
      showErrorToast("Erro", error.message || "Erro ao adicionar receita");
      console.error("Supabase error adding revenue:", error);
    } finally {
      setLoading(false);
    }
  };

  const green3DStyle: React.CSSProperties = {
    background: "linear-gradient(180deg, #20B978 0%, #078A50 100%)",
    border: "none",
    boxShadow: "0 1px 2px rgba(7, 138, 80, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.28), inset 0 -1px 0 rgba(5, 86, 50, 0.18)",
  };

  const oneOffFormContent = (
    <>
      <form
        id="income-form"
        onSubmit={handleSubmitOneOff}
        className={cn(isMobile ? "space-y-3 w-full" : "space-y-6 w-full")}
      >
        <div className="pt-2">
          <ToggleGroup
            type="single"
            value={isRecurring ? "recorrente" : "avulsa"}
            onValueChange={handleToggleChange}
            className={cn("w-full justify-center", isMobile ? "gap-x-2" : "gap-x-4")}
          >
            <ToggleGroupItem
              value="avulsa"
              className={cn(
                "flex-1 rounded-xl flex items-center justify-center transition-all duration-200 !opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20A66A]/45 focus-visible:ring-offset-1 antialiased",
                !isRecurring
                  ? "!text-white font-semibold tracking-[-0.01em] border-none hover:-translate-y-[0.5px] active:translate-y-[0.5px]"
                  : "!bg-white !text-[#475569] font-medium tracking-[-0.01em] hover:!bg-[#F8FAFC] hover:!border-[#C7DFD3]",
                isMobile ? "!h-[39px] py-0.5 text-sm" : "text-[14.5px]"
              )}
              style={!isRecurring
                ? {
                    ...green3DStyle,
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
                strokeWidth={2.2}
              />{" "}
              Avulsa
            </ToggleGroupItem>
            <ToggleGroupItem
              value="recorrente"
              className={cn(
                "flex-1 rounded-xl flex items-center justify-center transition-all duration-200 !opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20A66A]/45 focus-visible:ring-offset-1 antialiased",
                isRecurring
                  ? "!text-white font-semibold tracking-[-0.01em] border-none hover:-translate-y-[0.5px] active:translate-y-[0.5px]"
                  : "!bg-white !text-[#475569] font-medium tracking-[-0.01em] hover:!bg-[#F8FAFC] hover:!border-[#C7DFD3]",
                isMobile ? "!h-[39px] py-0.5 text-sm" : "text-[14.5px]"
              )}
              style={isRecurring
                ? {
                    ...green3DStyle,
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
                strokeWidth={2.2}
              />{" "}
              Recorrente
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div>
          <Label htmlFor="tipo" className={cn("text-slate-500 font-semibold mb-1.5 inline-block", isMobile ? "text-[13px]" : "text-[15px]")}>
            Subcategoria de Receita
          </Label>
          <div className="flex gap-2">
            <Popover open={isSubcategoryOpen} onOpenChange={(open) => {
              setIsSubcategoryOpen(open);
              if (open) setSearchQuery("");
            }}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={isSubcategoryOpen}
                  type="button"
                  className={cn(
                    "flex-1 min-w-0 justify-between font-medium transition-all duration-200 input-3d-premium input-white rounded-xl text-left border-[#C8DFD4] border",
                    isMobile ? "!h-[39px] text-sm px-3" : "h-10 px-3",
                    getBorderClass({
                      isInvalid: validationErrors.tipoReceitaId,
                      isValid: validationErrors.tipoReceitaId === false,
                    }),
                    tipoReceitaId === UNSELECTED_VALUE ? "text-slate-500 font-normal" : "text-gray-800"
                  )}
                  style={{ fontWeight: tipoReceitaId === UNSELECTED_VALUE ? "normal" : 500 }}
                >
                  {tipoReceitaId !== UNSELECTED_VALUE
                    ? (() => {
                        const sel = incomeSubcategories.find((cat) => cat.id === tipoReceitaId);
                        return sel ? (
                          <span className="flex items-center gap-2 truncate min-w-0">
                            <span className="shrink-0"><DynamicIcon name={sel.icone} className="w-4 h-4" /></span>
                            <span className="truncate">{sel.nome}</span>
                          </span>
                        ) : (
                          <span className="truncate">Selecione a subcategoria</span>
                        );
                      })()
                    : <span className="truncate">Selecione a subcategoria</span>}
                  <ChevronDown className="h-4 w-4 shrink-0 opacity-50 ml-2" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="p-0 rounded-2xl shadow-xl w-[--radix-popover-trigger-width] bg-white border border-slate-100 !backdrop-blur-none overflow-hidden"
                align="start"
                collisionPadding={12}
              >
                <div className="flex flex-col">
                  <div className="hidden md:flex items-center border-b border-slate-100 px-3 shrink-0 bg-white">
                    <span className="text-sm mr-2 opacity-70">🔎</span>
                    <input
                      className="flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
                      placeholder="Buscar subcategoria..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <div
                    className={cn(
                      "overflow-y-auto p-1.5 scroll-smooth",
                      isMobile && "no-scrollbar"
                    )}
                    style={{ maxHeight: isMobile ? "279px" : "490px" }}
                  >
                    {(() => {
                      const normalizedQuery = searchQuery.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                      const filtered = incomeSubcategories.filter(cat => {
                        if (!searchQuery) return true;
                        const normalizedName = cat.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                        return normalizedName.includes(normalizedQuery);
                      });
                      return filtered.length === 0 ? (
                        <div className="py-6 text-center text-sm text-slate-500">
                          Nenhuma subcategoria encontrada.
                        </div>
                      ) : (
                        filtered.map((tipo) => (
                          <div
                            key={tipo.id}
                            className={cn(
                              "relative flex w-full select-none items-center rounded-xl px-2.5 text-sm outline-none cursor-pointer transition-colors mb-0.5 last:mb-0",
                              isMobile ? "py-1" : "h-[28px]",
                              tipo.id === tipoReceitaId ? "bg-emerald-50 hover:bg-emerald-100/70" : "hover:bg-slate-100/80 active:bg-slate-200/60"
                            )}
                            onClick={() => {
                              setTipoReceitaId(tipo.id);
                              setValidationErrors((prev) => ({ ...prev, tipoReceitaId: false }));
                              setIsSubcategoryOpen(false);
                            }}
                          >
                            <span className="flex items-center gap-2.5 w-full">
                              <span className="shrink-0"><DynamicIcon name={tipo.icone} className="w-5 h-5" /></span>
                              <span className="text-slate-700 font-medium truncate">{tipo.nome}</span>
                            </span>
                          </div>
                        ))
                      );
                    })()}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setIsAddSubcategoryModalOpen(true)}
              className={cn(
                "p-0 flex items-center justify-center rounded-xl border-none transition-all hover:-translate-y-[0.5px] active:translate-y-[0.5px] active:scale-95 flex-shrink-0 !opacity-100",
                isMobile ? "!h-[39px] w-[34px] text-sm" : "h-10 w-9 text-base"
              )}
              style={{
                ...green3DStyle,
                opacity: 1,
              } as any}
            >
              <Plus className="h-[18px] w-[18px] text-white" strokeWidth={2.6} />
            </Button>
          </div>
        </div>

        <div>
          <Label htmlFor="valor" className={cn("text-slate-500 font-semibold mb-1.5 inline-block", isMobile ? "text-[13px]" : "text-[15px]")}>
            Valor (R$)
          </Label>
          <CurrencyBR
            value={valor}
            onChange={(v) => {
              setValor(v);
              setValidationErrors((prev) => ({ ...prev, valor: false }));
            }}
            className={cn(
              isMobile ? "!h-[39px] text-sm" : "h-10",
              "w-full text-gray-800 font-medium transition-all duration-200 rounded-xl input-3d-premium input-white",
              getBorderClass({
                isInvalid: validationErrors.valor,
                isValid: validationErrors.valor === false,
              })
            )}
          />
        </div>

        <div>
          <Label htmlFor="data" className={cn("text-slate-500 font-semibold mb-1.5 inline-block", isMobile ? "text-[13px]" : "text-[15px]")}>
            Data
          </Label>
          <Button
            type="button"
            variant={"outline"}
            onClick={() => setIsCalendarOpen(true)}
            className={cn(
              "w-full justify-start text-left font-normal transition-all duration-200 input-3d-premium input-white",
              isMobile ? "!h-[39px] text-sm" : "h-10",
              !data && "text-muted-foreground",
              getBorderClass({
                isInvalid: validationErrors.data,
                isValid: validationErrors.data === false,
              })
            )}
          >
            <DynamicIcon name="📅" className="mr-2 h-4 w-4 text-[#1e3a8a]/70" />
            {data ? format(data, "PPP", { locale: ptBR }) : <span>Selecione uma data</span>}
          </Button>
          <DatePickerModal 
            isOpen={isCalendarOpen}
            setIsOpen={setIsCalendarOpen}
            date={data}
            onSelect={(date) => {
              setData(date);
              setValidationErrors((prev) => ({ ...prev, data: false }));
            }}
          />
        </div>

        <div>
          <Label htmlFor="descricao" className={cn("text-slate-500 font-semibold mb-0.5 inline-block", isMobile ? "text-[13px]" : "text-[15px]")}>
            Descrição
          </Label>
          <Textarea
            id="descricao"
            value={descricao}
            onChange={(e) => {
              let val = e.target.value;
              if (val.length > 0) {
                val = val.charAt(0).toUpperCase() + val.slice(1);
              }
              setDescricao(val);
            }}
            placeholder="Detalhes sobre a receita..."
            rows={2}
            maxLength={45}
            className={cn(
              "input-3d-premium input-white resize-none py-1.5 px-3",
              isMobile ? "min-h-[61px] h-[61px] text-sm" : "min-h-[61px] h-[61px]",
              getBorderClass({})
            )}
          />
        </div>

        <div style={isMobile ? { paddingTop: "7px", paddingBottom: "7px" } : {}}>
          <RevenueStatusToggle
            status={status}
            setStatus={(val) => setStatus(val as ReceitaStatus)}
            isMobile={isMobile}
          />
        </div>

        {/* Submit Button Logic */}
        <div>
          <Button
            type={isExpired ? "button" : "submit"}
            form={isExpired ? undefined : "income-form"}
            onClick={isExpired ? handleBlockedClick : undefined}
            className={cn(
              "w-full rounded-xl text-white border-none transition-all hover:-translate-y-[1px] active:translate-y-[1px] flex items-center justify-center gap-2 font-semibold text-[17px] tracking-[-0.01em] antialiased",
              isMobile ? "h-11" : "h-12",
              isExpired && "opacity-80"
            )}
            style={{
              background: "linear-gradient(180deg, #20B978 0%, #078A50 100%)",
              boxShadow: "0 1px 2px rgba(7, 138, 80, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.28), inset 0 -1px 0 rgba(5, 86, 50, 0.18)",
              fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            } as any}
            disabled={!isExpired && loading}
          >
            <Save className={cn(isMobile ? "h-[18px] w-[18px]" : "h-[19px] w-[19px]")} strokeWidth={2.2} />
            {loading && !isExpired ? "Salvando..." : "Salvar Receita"}
            {isExpired && <span className="ml-1.5 text-base">🔒</span>}
          </Button>
        </div>
      </form>
      <AddSubcategoryModal
        isOpen={isAddSubcategoryModalOpen}
        onOpenChange={setIsAddSubcategoryModalOpen}
        onAddCategory={(cat) => addCategoryMutation.mutate(cat)}
        allCategories={fetchedCategories}
        defaultParentId="receitas_e_investimentos"
      />
    </>
  );



  return (
    <div
      className={cn(
        "flex flex-col min-h-screen md:pt-[72px]",
        !isMobile && "global-bg"
      )}
      style={isMobile ? {
        background: "var(--app-background-mobile)"
      } : undefined}
    >

      {/* HEADER PREMIUM — FINTECH STYLE (RECEITAS THEME) */}
      {!isMobile && (
        <div className="relative h-[220px] w-full overflow-hidden bg-transparent">
          <div className="container-app relative z-10 pt-[28px] md:pt-[42px] flex justify-between items-start">
            <div>
              <div className="flex items-start gap-3">
                <Button
                  variant="ghost"
                  className="border-none mt-1 p-2 rounded-xl flex items-center justify-center cursor-pointer hover:-translate-y-[0.5px] hover:scale-105 active:scale-95 transition-all h-auto w-auto"
                  style={green3DStyle}
                  onClick={() => navigate("/lancamentos?type=income")}
                >
                  <DynamicIcon
                    name="TrendingUp"
                    className="!text-white h-6 w-6"
                    strokeWidth={3}
                  />
                </Button>
                <div className="flex flex-col" style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}>
                  <h1 className="font-bold tracking-[-0.02em] -mt-0.5 text-2xl text-[#159B62] antialiased">
                    Nova Receita
                  </h1>
                  <p className="text-sm font-medium text-[#64748B] -mt-0.5 tracking-normal antialiased">
                    Registre seus ganhos
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-1 font-bold text-sm !text-[#159B62] hover:opacity-80 transition-colors bg-transparent border-none outline-none focus:outline-none shadow-none mt-2 pr-4 cursor-pointer"
            >
              <DynamicIcon name="ArrowLeft" className="h-[18px] w-[18px]" strokeWidth={2.5} />
              Voltar
            </button>
          </div>
        </div>
      )}

      <main
        className={cn(
          "container-app relative z-20 flex-grow",
          isMobile ? "pb-0" : "-mt-[86px] pb-20 space-y-6"
        )}
      >
        {isMobile ? (
          <div className="!fixed top-[calc(3.5rem+env(safe-area-inset-top))] left-0 right-0 pt-0 pb-0 bottom-0 overflow-hidden z-30 !pl-[14px] !pr-[14px] bg-transparent">
            <div className="h-full overflow-y-auto [&::-webkit-scrollbar]:hidden pb-0 px-0 pt-[7px]">
              <div className="flex flex-col gap-6 pb-6 px-0">
                <div 
                  className="nova-receita-card rounded-[18px] p-4 mb-6 flex flex-col gap-4 relative overflow-hidden" 
                  style={{ 
                    background: "linear-gradient(180deg, #F7FCF9 0%, #EFF9F3 50%, #E3F5EA 100%)", 
                    border: "1px solid rgba(200, 223, 212, 0.78)", 
                    backgroundClip: "padding-box", 
                    boxShadow: "0 6px 20px rgba(21, 155, 98, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.95)", 
                    backdropFilter: "blur(14px)", 
                    WebkitBackdropFilter: "blur(14px)" 
                  }}
                >
                  {/* Faixas curvas, translúcidas e reflexos suaves — identidade verde receitas */}
                  <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden rounded-[18px]" style={{ zIndex: 0 }}>
                    <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 400 480">
                      <defs>
                        <linearGradient id="wave-grad-receitas-top" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#E0F5E9" stopOpacity="0.55" />
                          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.10" />
                        </linearGradient>
                        <linearGradient id="wave-grad-receitas-form" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
                          <stop offset="100%" stopColor="#D4F0E0" stopOpacity="0.30" />
                        </linearGradient>
                      </defs>
                      {/* Curva suave superior */}
                      <path d="M 0,0 L 210,0 C 155,58 95,88 0,104 Z" fill="url(#wave-grad-receitas-top)" />
                      <path d="M 0,98 C 92,82 152,52 204,0" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" />
                      {/* Onda suave inferior */}
                      <path d="M 0,480 Q 120,340 235,375 T 400,295 L 400,480 Z" fill="url(#wave-grad-receitas-form)" />
                      <path d="M 0,432 Q 128,332 238,370 T 400,295" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.1" />
                    </svg>
                  </div>

                  {/* Camada Soft Glassmorphism: Brilho translúcido e reflexo radial nos cantos superiores */}
                  <div 
                    aria-hidden="true" 
                    className="absolute inset-0 pointer-events-none rounded-[18px]" 
                    style={{ 
                      zIndex: 0,
                      background: `
                        radial-gradient(circle at 18% 0%, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0.35) 32%, transparent 68%),
                        radial-gradient(circle at 85% 10%, rgba(255, 255, 255, 0.50) 0%, transparent 45%)
                      `
                    }} 
                  />

                  <div style={{ position: "relative", zIndex: 1, fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}>
                    <div className="flex justify-between items-start mb-[19px]">
                      <div className="flex items-start gap-3">
                        <Button
                          variant="ghost"
                          className="w-9 h-9 p-0 flex items-center justify-center cursor-pointer rounded-xl border-none transition-all hover:-translate-y-[0.5px] hover:scale-105 active:scale-90 shrink-0 mt-0"
                          style={green3DStyle}
                          onClick={() => navigate("/lancamentos?type=income")}
                        >
                          <DynamicIcon
                            name="TrendingUp"
                            className="h-[18px] w-[18px] !text-white"
                            strokeWidth={2.5}
                          />
                        </Button>
                        <div className="flex flex-col -translate-y-[4px]">
                          <h1 className="font-bold tracking-[-0.02em] -mt-0.5 text-[20px] text-[#159B62] antialiased" style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}>
                            Nova Receita
                          </h1>
                          <p className="font-medium -mt-0.5 leading-[16px] text-[12px] text-[#64748B] antialiased" style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}>
                            Registre seus ganhos
                          </p>
                        </div>
                      </div>

                      <Button
                        variant="ghost"
                        onClick={() => navigate(-1)}
                        className="h-8 px-2 font-semibold text-sm transition-all active:scale-95 !text-[#159B62] hover:bg-transparent bg-transparent border-none p-0 shadow-none antialiased"
                      >
                        <DynamicIcon name="ArrowLeft" className="mr-1.5 h-4 w-4 !text-[#159B62]" strokeWidth={2.5} />
                        Voltar
                      </Button>
                    </div>

                    {oneOffFormContent}
                  </div>
                </div>
              </div>
              <div style={{ marginTop: "-12px", marginBottom: "0px" }}>
                <Footer isMobile={isMobile} user={user} />
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.6fr] gap-6">
            <div className="space-y-6">
              <Card
                className="nova-receita-card p-6 lg:px-6 rounded-[24px] shadow-sm card-receitas"
                style={{
                  background: "linear-gradient(180deg, #F9FDFB 0%, #F3FAF6 50%, #ECF7F0 100%)",
                  border: "1px solid rgba(200, 223, 212, 0.85)",
                  boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
                }}
              >
                {oneOffFormContent}
              </Card>
            </div>

            <div className="h-full">
              <RevenueByTypeChart
                revenues={revenues.filter(r => {
                  const revenueDate = new Date(r.data);
                  const now = new Date();
                  return revenueDate.getMonth() === now.getMonth() &&
                    revenueDate.getFullYear() === now.getFullYear();
                })}
                revenueTypes={incomeSubcategories}
                annualTotalValue={revenues
                  .filter(r => new Date(r.data).getFullYear() === new Date().getFullYear())
                  .reduce((sum, r) => sum + r.valor, 0)
                }
              />
            </div>
          </div>
        )}
      </main>
      {!isMobile && (
        <Footer
          isMobile={isMobile}
          className="mt-auto pt-8"
          user={user}
        />
      )}
    </div>
  );
}

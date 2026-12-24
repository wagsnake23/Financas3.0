import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/contexts/ToastContext";
import DynamicIcon from "@/components/DynamicIcon";
import { Footer } from "@/components/Footer";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Meta, AppCategory } from "@/types/finance";
import { useCategories } from "@/hooks/useCategories";
import { cn, getBorderClass, formatCurrency } from "@/lib/utils";
import { format, addMonths, differenceInMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarIcon, CheckCircle2 } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DatePickerModal } from "@/components/ui/DatePickerModal";
import CurrencyBR from "@/components/ui/currency-br";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useProfile } from "@/hooks/useProfile";
import { getCategoryColor } from "@/lib/categoryColors";
import EmojiPicker, { EmojiClickData } from "emoji-picker-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

const UNSELECTED_VALUE = "unselected";
// Removido toast styles isolados, utilizando ToastContext global

export default function Metas() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: profile } = useProfile(user?.id);
  const isExpired = profile?.isExpired;
  const { showSuccessToast, showErrorToast } = useToast();

  // Form states
  const [selectedParentId, setSelectedParentId] = useState(UNSELECTED_VALUE);
  const [nomeMeta, setNomeMeta] = useState("");
  const [icone, setIcone] = useState("🎯");
  const [valorObjetivo, setValorObjetivo] = useState<number | undefined>(undefined);
  const [valorMensal, setValorMensal] = useState<number | undefined>(undefined);
  const [dataLimite, setDataLimite] = useState<Date | undefined>(undefined);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [loadingForm, setLoadingForm] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, boolean>>({});

  // Edit states
  const [editingMeta, setEditingMeta] = useState<(Meta & { subcategoria?: AppCategory }) | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editSelectedParentId, setEditSelectedParentId] = useState(UNSELECTED_VALUE);
  const [editNomeMeta, setEditNomeMeta] = useState("");
  const [editIcone, setEditIcone] = useState("🎯");
  const [editValorObjetivo, setEditValorObjetivo] = useState<number | undefined>(undefined);
  const [editValorMensal, setEditValorMensal] = useState<number | undefined>(undefined);
  const [editDataLimite, setEditDataLimite] = useState<Date | undefined>(undefined);
  const [isEditCalendarOpen, setIsEditCalendarOpen] = useState(false);
  const [showEditEmojiPicker, setShowEditEmojiPicker] = useState(false);
  const [editValidationErrors, setEditValidationErrors] = useState<Record<string, boolean>>({});

  // Delete states
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [metaToDelete, setMetaToDelete] = useState<(Meta & { subcategoria?: AppCategory }) | null>(null);
  const [deleteHasDependencies, setDeleteHasDependencies] = useState(false);

  // Fetch all categories
  const { data: allCategories = [], isLoading: isLoadingCategories } = useCategories(user?.id);

  const parentCategories = useMemo(() => {
    return allCategories.filter(c => c.parent_id === null && !["receitas", "investimentos", "receitas e investimentos"].includes(c.nome.toLowerCase()));
  }, [allCategories]);

  // Fetch metas
  const { data: metas = [], isLoading: isLoadingMetas } = useQuery<Meta[]>({
    queryKey: ["metas", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("metas")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Meta[];
    },
    enabled: !!user,
  });

  // Fetch valor realizado for all metas (aggregated query)
  const metaCategoriaIds = useMemo(() => metas.map(m => m.categoria_id), [metas]);

  const { data: realizadoMap = {} } = useQuery<Record<string, number>>({
    queryKey: ["metas-realizado", user?.id, metaCategoriaIds],
    queryFn: async () => {
      if (!user?.id || metaCategoriaIds.length === 0) return {};
      
      // Buscar todas as despesas vinculadas às subcategorias das metas
      const { data: despesas, error: despError } = await supabase
        .from("despesas")
        .select("id, categoria_id")
        .eq("user_id", user.id)
        .in("categoria_id", metaCategoriaIds);
      
      if (despError) throw despError;
      if (!despesas || despesas.length === 0) return {};

      const despesaIds = despesas.map(d => d.id);
      
      // Buscar todas as parcelas pagas dessas despesas
      const { data: parcelas, error: parcError } = await supabase
        .from("despesas_parcelas")
        .select("despesa_id, valor_parcela")
        .in("despesa_id", despesaIds)
        .eq("pago", true);

      if (parcError) throw parcError;
      if (!parcelas || parcelas.length === 0) return {};

      // Mapear despesa_id → categoria_id
      const despesaCategoriaMap: Record<string, string> = {};
      despesas.forEach(d => {
        if (d.categoria_id) despesaCategoriaMap[d.id] = d.categoria_id;
      });

      // Agrupar por categoria_id
      const result: Record<string, number> = {};
      parcelas.forEach(p => {
        const catId = despesaCategoriaMap[p.despesa_id];
        if (catId) {
          result[catId] = (result[catId] || 0) + Number(p.valor_parcela);
        }
      });

      return result;
    },
    enabled: !!user && metaCategoriaIds.length > 0,
  });

  // Build calculated metas with subcategoria info
  const calculatedMetas = useMemo(() => {
    return metas.map(meta => {
      const subcategoria = allCategories.find(c => c.id === meta.categoria_id);
      const parentCat = subcategoria ? allCategories.find(c => c.id === subcategoria.parent_id) : null;
      const realizado = realizadoMap[meta.categoria_id] || 0;
      const restante = Math.max(0, meta.valor_objetivo - realizado);
      const percentual = meta.valor_objetivo > 0 ? Math.min(100, (realizado / meta.valor_objetivo) * 100) : 0;
      const concluida = percentual >= 100;

      // Previsão
      const mesesRestantes = meta.valor_mensal > 0 ? Math.ceil(restante / meta.valor_mensal) : null;
      const dataCriacao = meta.created_at ? new Date(meta.created_at) : new Date();
      const previsaoConclusao = mesesRestantes !== null ? addMonths(dataCriacao, Math.ceil(meta.valor_objetivo / meta.valor_mensal)) : null;
      
      // Previsão baseada no restante
      const previsaoRestante = mesesRestantes !== null ? addMonths(new Date(), mesesRestantes) : null;

      // Data limite analysis
      let valorMensalNecessario: number | null = null;
      let ritmoSuficiente: boolean | null = null;
      if (meta.data_limite) {
        const limite = new Date(meta.data_limite + "T12:00:00");
        const mesesAteLimite = Math.max(1, differenceInMonths(limite, new Date()));
        valorMensalNecessario = restante / mesesAteLimite;
        ritmoSuficiente = meta.valor_mensal >= valorMensalNecessario;
      }

      // Realizado mensal médio
      const mesesDesdeInicio = Math.max(1, differenceInMonths(new Date(), dataCriacao));
      const realizadoMensal = realizado / mesesDesdeInicio;

      return {
        ...meta,
        subcategoria,
        parentCat,
        realizado,
        restante,
        percentual,
        concluida,
        mesesRestantes,
        previsaoRestante,
        valorMensalNecessario,
        ritmoSuficiente,
        realizadoMensal,
      };
    });
  }, [metas, allCategories, realizadoMap]);

  // Ordenação visual: metas pendentes primeiro, alcançadas depois (sem alterar os registros originais)
  const metasEmAndamento = useMemo(() => calculatedMetas.filter(m => !m.concluida), [calculatedMetas]);
  const metasAlcancadas = useMemo(() => calculatedMetas.filter(m => m.concluida), [calculatedMetas]);

  // Stats
  const stats = useMemo(() => {
    const ativas = calculatedMetas.filter(m => !m.concluida).length;
    const concluidas = calculatedMetas.filter(m => m.concluida).length;
    const totalObjetivo = calculatedMetas.reduce((s, m) => s + m.valor_objetivo, 0);
    const totalRealizado = calculatedMetas.reduce((s, m) => s + m.realizado, 0);
    const progressoGeral = totalObjetivo > 0 ? Math.min(100, (totalRealizado / totalObjetivo) * 100) : 0;
    return { ativas, concluidas, totalObjetivo, totalRealizado, progressoGeral };
  }, [calculatedMetas]);

  // Próxima conquista (meta ativa mais perto de 100%)
  const proximaConquista = useMemo(() => {
    const ativas = calculatedMetas.filter(m => !m.concluida && m.percentual > 0);
    if (ativas.length === 0) return null;
    return ativas.sort((a, b) => b.percentual - a.percentual)[0];
  }, [calculatedMetas]);

  // Mutations
  const addMetaMutation = useMutation({
    mutationFn: async (params: { parentId: string; nome: string; icone: string; valorObjetivo: number; valorMensal: number; dataLimite?: string | null }) => {
      if (!user?.id) throw new Error("Usuário não autenticado.");
      
      const parent = allCategories.find(c => c.id === params.parentId);
      if (!parent) throw new Error("Categoria principal não encontrada.");

      // Verificar duplicidade
      const existingSub = allCategories.find(c => 
        c.parent_id === params.parentId && 
        c.nome.toLowerCase() === params.nome.toLowerCase() &&
        (c.user_id === user.id || c.user_id === null)
      );
      if (existingSub) throw new Error(`Já existe uma subcategoria "${params.nome}" nesta categoria.`);

      // 1. Criar subcategoria
      const subId = crypto.randomUUID();
      const corHerdada = getCategoryColor(parent, allCategories);
      const { error: subError } = await supabase
        .from("categorias")
        .insert({
          id: subId,
          nome: params.nome.trim(),
          icone: params.icone,
          cor: corHerdada,
          parent_id: params.parentId,
          user_id: user.id,
          forma_pagamento: null,
        });
      
      if (subError) throw subError;

      // 2. Criar meta
      const { error: metaError } = await supabase
        .from("metas")
        .insert({
          user_id: user.id,
          categoria_id: subId,
          valor_objetivo: params.valorObjetivo,
          valor_mensal: params.valorMensal,
          data_limite: params.dataLimite || null,
        });

      if (metaError) {
        // Rollback: remover subcategoria órfã
        await supabase.from("categorias").delete().eq("id", subId);
        throw metaError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["metas", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["metas-realizado", user?.id] });
      showSuccessToast("Meta criada com sucesso!");
      // Reset form
      setSelectedParentId(UNSELECTED_VALUE);
      setNomeMeta("");
      setIcone("🎯");
      setValorObjetivo(undefined);
      setValorMensal(undefined);
      setDataLimite(undefined);
      setValidationErrors({});
    },
    onError: (error) => {
      showErrorToast("Erro ao criar meta", error.message);
    },
    onSettled: () => setLoadingForm(false),
  });

  const updateMetaMutation = useMutation({
    mutationFn: async (params: { metaId: string; categoriaId: string; nome: string; icone: string; parentId: string; valorObjetivo: number; valorMensal: number; dataLimite?: string | null }) => {
      if (!user?.id) throw new Error("Usuário não autenticado.");

      // Atualizar subcategoria (nome e ícone)
      const parent = allCategories.find(c => c.id === params.parentId);
      const corHerdada = parent ? getCategoryColor(parent, allCategories) : "hsl(210, 70%, 50%)";
      
      const { error: subError } = await supabase
        .from("categorias")
        .update({
          nome: params.nome.trim(),
          icone: params.icone,
          cor: corHerdada,
          parent_id: params.parentId,
        })
        .eq("id", params.categoriaId);
      
      if (subError) throw subError;

      // Atualizar meta
      const { error: metaError } = await supabase
        .from("metas")
        .update({
          valor_objetivo: params.valorObjetivo,
          valor_mensal: params.valorMensal,
          data_limite: params.dataLimite || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", params.metaId);

      if (metaError) throw metaError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["metas", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
      showSuccessToast("Meta atualizada!");
      setIsEditModalOpen(false);
      setEditingMeta(null);
    },
    onError: (error) => {
      showErrorToast("Erro ao atualizar meta", error.message);
    },
  });

  const deleteMetaMutation = useMutation({
    mutationFn: async (params: { metaId: string; categoriaId: string; deleteSubcategoria: boolean }) => {
      if (!user?.id) throw new Error("Usuário não autenticado.");

      // 1. Excluir a meta
      const { error: metaError } = await supabase
        .from("metas")
        .delete()
        .eq("id", params.metaId);
      if (metaError) throw metaError;

      // 2. Se não houver dependências, excluir a subcategoria
      if (params.deleteSubcategoria) {
        const { error: subError } = await supabase
          .from("categorias")
          .delete()
          .eq("id", params.categoriaId);
        if (subError) {
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["metas", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["metas-realizado", user?.id] });
      showSuccessToast("Meta excluída!");
      setIsConfirmDeleteOpen(false);
      setMetaToDelete(null);
    },
    onError: (error) => {
      showErrorToast("Erro ao excluir meta", error.message);
      setIsConfirmDeleteOpen(false);
    },
  });

  // Handlers
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, boolean> = {};
    let hasError = false;

    if (!selectedParentId || selectedParentId === UNSELECTED_VALUE) { newErrors.selectedParentId = true; hasError = true; }
    if (!nomeMeta.trim()) { newErrors.nomeMeta = true; hasError = true; }
    if (valorObjetivo === undefined || valorObjetivo <= 0) { newErrors.valorObjetivo = true; hasError = true; }
    if (valorMensal === undefined || valorMensal <= 0) { newErrors.valorMensal = true; hasError = true; }

    setValidationErrors(newErrors);
    if (hasError) {
      setTimeout(() => {
        if (newErrors.selectedParentId) {
          document.getElementById("selectedParentId")?.focus();
        } else if (newErrors.nomeMeta) {
          document.getElementById("nomeMeta")?.focus();
        } else if (newErrors.valorObjetivo) {
          document.getElementById("valorObjetivo")?.focus();
        } else if (newErrors.valorMensal) {
          document.getElementById("valorMensal")?.focus();
        }
      }, 50);
      return;
    }

    setLoadingForm(true);

    let finalNome = nomeMeta.trim();
    if (finalNome.length > 0) {
      finalNome = finalNome.charAt(0).toUpperCase() + finalNome.slice(1);
    }

    addMetaMutation.mutate({
      parentId: selectedParentId,
      nome: finalNome,
      icone,
      valorObjetivo: valorObjetivo!,
      valorMensal: valorMensal!,
      dataLimite: dataLimite ? format(dataLimite, "yyyy-MM-dd") : null,
    });
  };

  const handleBlockedClick = (e: React.MouseEvent) => {
    e.preventDefault();
    showErrorToast("🔒 Sua assinatura expirou. Renove para voltar a editar seus dados.");
  };

  const handleEditClick = (meta: typeof calculatedMetas[0]) => {
    setEditingMeta(meta);
    setEditSelectedParentId(meta.subcategoria?.parent_id || UNSELECTED_VALUE);
    setEditNomeMeta(meta.subcategoria?.nome || "");
    setEditIcone(meta.subcategoria?.icone || "🎯");
    setEditValorObjetivo(meta.valor_objetivo);
    setEditValorMensal(meta.valor_mensal);
    setEditDataLimite(meta.data_limite ? new Date(meta.data_limite + "T12:00:00") : undefined);
    setEditValidationErrors({});
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = () => {
    if (!editingMeta) return;
    const newErrors: Record<string, boolean> = {};
    let hasError = false;

    if (!editSelectedParentId || editSelectedParentId === UNSELECTED_VALUE) { newErrors.editselectedParentId = true; hasError = true; }
    if (!editNomeMeta.trim()) { newErrors.editnomeMeta = true; hasError = true; }
    if (editValorObjetivo === undefined || editValorObjetivo <= 0) { newErrors.editvalorObjetivo = true; hasError = true; }
    if (editValorMensal === undefined || editValorMensal <= 0) { newErrors.editvalorMensal = true; hasError = true; }

    setEditValidationErrors(newErrors);
    if (hasError) {
      setTimeout(() => {
        if (newErrors.editselectedParentId) {
          document.getElementById("editselectedParentId")?.focus();
        } else if (newErrors.editnomeMeta) {
          document.getElementById("editnomeMeta")?.focus();
        } else if (newErrors.editvalorObjetivo) {
          document.getElementById("editvalorObjetivo")?.focus();
        } else if (newErrors.editvalorMensal) {
          document.getElementById("editvalorMensal")?.focus();
        }
      }, 50);
      return;
    }

    let finalNome = editNomeMeta.trim();
    if (finalNome.length > 0) {
      finalNome = finalNome.charAt(0).toUpperCase() + finalNome.slice(1);
    }

    updateMetaMutation.mutate({
      metaId: editingMeta.id,
      categoriaId: editingMeta.categoria_id,
      nome: finalNome,
      icone: editIcone,
      parentId: editSelectedParentId,
      valorObjetivo: editValorObjetivo!,
      valorMensal: editValorMensal!,
      dataLimite: editDataLimite ? format(editDataLimite, "yyyy-MM-dd") : null,
    });
  };

  const handleDeleteClick = async (meta: typeof calculatedMetas[0]) => {
    // Verificar dependências
    const { count, error } = await supabase
      .from("despesas")
      .select("id", { count: "exact", head: true })
      .eq("categoria_id", meta.categoria_id);
    
    const hasDeps = !error && (count || 0) > 0;
    setDeleteHasDependencies(hasDeps);
    setMetaToDelete(meta);
    setIsConfirmDeleteOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!metaToDelete) return;
    deleteMetaMutation.mutate({
      metaId: metaToDelete.id,
      categoriaId: metaToDelete.categoria_id,
      deleteSubcategoria: !deleteHasDependencies,
    });
  };

  // Chart data
  const chartData = useMemo(() => {
    if (stats.totalObjetivo === 0) return [];
    return [
      { name: "Realizado", value: stats.totalRealizado, color: "#22c55e" },
      { name: "Restante", value: Math.max(0, stats.totalObjetivo - stats.totalRealizado), color: "#e2e8f0" },
    ];
  }, [stats]);



  // Card styles reusable
  const novaMetaCardStyle = {
    background: "linear-gradient(135deg, #f8fbff 0%, #f4f7fc 100%)",
    backgroundBlendMode: "soft-light" as const,
    backdropFilter: "blur(6px)",
    borderColor: "rgba(0, 0, 0, 0.06)",
    boxShadow: "0 4px 12px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.03)"
  };

  const minhasMetasCardStyle = {
    background: "linear-gradient(135deg, #f9fbff 0%, #f5f7fb 100%)",
    backgroundBlendMode: "soft-light" as const,
    backdropFilter: "blur(6px)",
    borderColor: "rgba(0, 0, 0, 0.06)",
    boxShadow: "0 4px 12px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.03)"
  };

  const accentColor = "#C2410C"; // Orange-700 for Metas
  const accentColorLight = "#FFEDD5"; // Orange-100

  // Render form fields (shared between create + edit)
  const renderFormFields = (
    parentId: string, setParentIdFn: (v: string) => void,
    nome: string, setNomeFn: (v: string) => void,
    currentIcone: string, setIconeFn: (v: string) => void,
    vObj: number | undefined, setVObjFn: (v: number) => void,
    vMen: number | undefined, setVMenFn: (v: number) => void,
    dLim: Date | undefined, setDLimFn: (v: Date | undefined) => void,
    calOpen: boolean, setCalOpenFn: (v: boolean) => void,
    emojiOpen: boolean, setEmojiOpenFn: (v: boolean) => void,
    errors: Record<string, boolean>, setErrorsFn: (v: Record<string, boolean>) => void,
    fieldPrefix: string
  ) => (
    <>
      {/* Categoria */}
      <div className="space-y-[6px]">
        <Label className={cn("text-[#283c5a]", isMobile && "text-xs")}>Categoria <span className="text-red-500 font-bold">*</span></Label>
        <Select
          value={parentId}
          onValueChange={(v) => { setParentIdFn(v); setErrorsFn({ ...errors, [`${fieldPrefix}selectedParentId`]: false }); }}
        >
          <SelectTrigger id={`${fieldPrefix}selectedParentId`} className={cn(
            "rounded-xl input-3d-premium bg-white transition-all duration-200 shadow-[inset_0_2px_4px_rgba(0,0,0,0.06)] text-gray-800",
            parentId === UNSELECTED_VALUE && "text-gray-400",
            "h-[50px] md:h-[42px] text-[15px] font-medium",
            getBorderClass({ isInvalid: errors[`${fieldPrefix}selectedParentId`], isValid: errors[`${fieldPrefix}selectedParentId`] === false, variant: "green" })
          )}>
            <SelectValue placeholder="Selecione a categoria" />
          </SelectTrigger>
          <SelectContent className="rounded-2xl border-none shadow-xl w-[var(--radix-select-trigger-width)]">
            <SelectItem value={UNSELECTED_VALUE} disabled className={cn(isMobile && "text-sm")}>Selecione a categoria</SelectItem>
            {parentCategories.map(cat => (
              <SelectItem key={cat.id} value={cat.id} className={cn(isMobile && "text-sm")}>
                <span className="flex items-center gap-2">
                  <DynamicIcon name={cat.icone} className="h-4 w-4" />
                  <span>{cat.nome}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Nome da Meta + Ícone */}
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div className="space-y-[6px]">
          <Label className={cn("text-[#283c5a]", isMobile && "text-xs")}>Nome da Meta <span className="text-red-500 font-bold">*</span></Label>
          <Input
            id={`${fieldPrefix}nomeMeta`}
            value={nome}
            onChange={(e) => { 
              let val = e.target.value;
              val = val.trimStart();
              if (val.length > 0) {
                val = val.charAt(0).toUpperCase() + val.slice(1);
              }
              setNomeFn(val); 
              setErrorsFn({ ...errors, [`${fieldPrefix}nomeMeta`]: false }); 
            }}
            placeholder="Ex: Trocar de carro"
            className={cn(
              "rounded-xl input-3d-premium bg-white transition-all duration-200 shadow-[inset_0_2px_4px_rgba(0,0,0,0.06)] text-gray-800",
              "h-[50px] md:h-[42px] text-[15px] font-medium",
              getBorderClass({ isInvalid: errors[`${fieldPrefix}nomeMeta`], isValid: errors[`${fieldPrefix}nomeMeta`] === false, variant: "green" })
            )}
          />
        </div>
        <div className="space-y-[6px]">
          <Label className={cn("text-[#283c5a]", isMobile && "text-xs")}>Ícone</Label>
          <Button
            type="button"
            variant="outline"
            onClick={() => setEmojiOpenFn(true)}
            className={cn(
              "rounded-xl input-3d-premium bg-white font-bold transition-all duration-200 text-2xl px-3",
              "h-[50px] w-[50px] md:h-[42px] md:w-[42px]"
            )}
          >
            {currentIcone}
          </Button>
        </div>
      </div>

      {/* Emoji Picker Modal */}
      <Dialog open={emojiOpen} onOpenChange={setEmojiOpenFn}>
        <DialogContent
          aria-describedby={undefined}
          className={cn(
            "p-0 overflow-hidden flex flex-col gap-0 !rounded-[28px] !border-2 !border-white shadow-2xl",
            isMobile ? "w-[98vw] max-w-full" : "sm:max-w-[850px]"
          )}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <div className="h-14 flex items-center justify-center border-b bg-gray-50/50">
            <DialogTitle className="font-black text-center text-lg">
              Escolha um Ícone
            </DialogTitle>
          </div>
          <div className="p-2 bg-white flex justify-center">
            <EmojiPicker
              onEmojiClick={(emojiData: EmojiClickData) => { setIconeFn(emojiData.emoji); setEmojiOpenFn(false); }}
              width="100%"
              height={isMobile ? 440 : 480}
              autoFocusSearch={false}
              searchDisabled={false}
              previewConfig={{ showPreview: false }}
              skinTonesDisabled={true}
              searchPlaceholder="Buscar..."
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Valores */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-[6px]">
          <Label className={cn("text-[#283c5a]", isMobile && "text-xs")}>Valor da Meta (R$) <span className="text-red-500 font-bold">*</span></Label>
          <CurrencyBR
            id={`${fieldPrefix}valorObjetivo`}
            value={vObj}
            onChange={(v) => { setVObjFn(v); setErrorsFn({ ...errors, [`${fieldPrefix}valorObjetivo`]: false }); }}
            className={cn(
              "rounded-xl input-3d-premium bg-white px-3 transition-all duration-200 shadow-[inset_0_2px_4px_rgba(0,0,0,0.06)] text-gray-800",
              "h-[50px] md:h-[42px] text-[15px] font-medium",
              getBorderClass({ isInvalid: errors[`${fieldPrefix}valorObjetivo`], isValid: errors[`${fieldPrefix}valorObjetivo`] === false, variant: "green" })
            )}
          />
        </div>
        <div className="space-y-[6px]">
          <Label className={cn("text-[#283c5a]", isMobile && "text-xs")}>Valor Mensal (R$) <span className="text-red-500 font-bold">*</span></Label>
          <CurrencyBR
            id={`${fieldPrefix}valorMensal`}
            value={vMen}
            onChange={(v) => { setVMenFn(v); setErrorsFn({ ...errors, [`${fieldPrefix}valorMensal`]: false }); }}
            className={cn(
              "rounded-xl input-3d-premium bg-white px-3 transition-all duration-200 shadow-[inset_0_2px_4px_rgba(0,0,0,0.06)] text-gray-800",
              "h-[50px] md:h-[42px] text-[15px] font-medium",
              getBorderClass({ isInvalid: errors[`${fieldPrefix}valorMensal`], isValid: errors[`${fieldPrefix}valorMensal`] === false, variant: "green" })
            )}
          />
        </div>
      </div>

      {/* Data Limite (Opcional) */}
      <div className="space-y-[6px]">
        <Label className={cn("text-[#283c5a]", isMobile && "text-xs")}>Data Limite (opcional)</Label>
        <Button
          variant="outline"
          type="button"
          onClick={() => setCalOpenFn(true)}
          className={cn(
            "w-full justify-start text-left rounded-xl shadow-[inset_0_2px_4px_rgba(0,0,0,0.06)]",
            "input-3d-premium bg-white px-3 transition-all duration-200",
            !dLim && "text-gray-400",
            "h-[50px] md:h-[42px] text-[15px] font-medium"
          )}
        >
          <DynamicIcon name="📅" className="mr-2 h-4 w-4 text-[#1e3a8a]/70" />
          {dLim ? format(dLim, "PPP", { locale: ptBR }) : <span>Sem data limite</span>}
        </Button>
        <DatePickerModal 
          isOpen={calOpen}
          setIsOpen={setCalOpenFn}
          date={dLim}
          onSelect={(d) => { setDLimFn(d); }}
        />
        {dLim && (
          <Button type="button" variant="ghost" size="sm" className="text-xs text-destructive h-6 px-2" onClick={() => setDLimFn(undefined)}>
            Remover data limite
          </Button>
        )}
      </div>
    </>
  );

  return (
    <div className={cn("flex flex-col min-h-[100dvh] relative global-bg metas-module", isMobile ? "pt-0" : "pt-[72px]")}>
      {isMobile && (
          <div
              className="absolute inset-0 z-10 pointer-events-none"
              style={{
                  background: "var(--app-background-mobile)"
              }}
          />
      )}
      
      {/* HEADER PREMIUM — FINTECH STYLE (METAS THEME) */}
      {!isMobile && (
        <div className="relative h-[160px] w-full overflow-hidden bg-transparent">
          <div className="container-app relative z-10 pt-[28px] md:pt-[42px] flex justify-between items-start">
            <div>
              <div className="flex items-start gap-3">
                <div
                  className="btn-3d btn-3d-icon p-2 rounded-xl flex items-center justify-center border-none cursor-default h-auto w-auto mt-1"
                  style={{ "--cor-topo": "#FFFFFF", "--cor-base": "#F1F5F9" } as any}
                >
                  <span className="text-xl select-none">🎯</span>
                </div>
                <div className="flex flex-col">
                  <h1 className="text-2xl font-extrabold text-[#C2410C] tracking-[0.5px] -mt-0.5" style={{ fontFamily: "'Inter', sans-serif" }}>
                    Minhas Metas
                  </h1>
                  <p className="text-sm font-bold text-slate-500 -mt-0.5 tracking-wider opacity-80">
                    Acompanhamento de Objetivos
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-1 font-bold text-sm !text-[#C2410C] hover:opacity-80 transition-colors bg-transparent border-none outline-none focus:outline-none shadow-none mt-2 pr-4 cursor-pointer"
            >
              <DynamicIcon name="ArrowLeft" className="h-[18px] w-[18px]" strokeWidth={2.5} />
              Voltar
            </button>
          </div>
        </div>
      )}

      <main className={cn("container-app relative z-20 flex-grow", isMobile ? "pt-[calc(4rem+env(safe-area-inset-top))] pb-4" : "pt-0 pb-8 -mt-6")}>
        
        {isMobile ? (
          /* ==================== MOBILE LAYOUT ==================== */
          <div className="grid grid-cols-1 gap-4">
            {/* Form Card */}
            <Card
              className="p-[24px_20px] rounded-[24px] relative overflow-hidden transition-all duration-300"
              style={{
                background: "radial-gradient(circle at top right, rgba(255,255,255,.85), transparent 60%), linear-gradient(135deg, rgba(234,88,12,.15) 0%, rgba(234,88,12,.08) 35%, rgba(234,88,12,.03) 70%, transparent 100%), #FFFaf5",
                border: "1px solid rgba(255,255,255,0.85)",
                backgroundClip: "padding-box",
                outline: "none",
                boxShadow: "0 4px 12px rgba(234,88,12,0.06), 0 1px 3px rgba(234,88,12,0.03), inset 0 1px 0 rgba(255,255,255,.95)"
              }}
            >
              <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden rounded-[24px]" style={{ zIndex: 0 }}>
                  <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 400 180">
                      <defs>
                          <linearGradient id="wave-grad-meta-mob" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.75" />
                              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.15" />
                          </linearGradient>
                      </defs>
                      <path d="M 60,0 C 150,55 240,65 380,15 L 400,0 Z" fill="rgba(255,255,255,0.5)" />
                      <path d="M 0,180 Q 120,115 220,135 T 400,85 L 400,180 Z" fill="url(#wave-grad-meta-mob)" />
                  </svg>
              </div>
              <div className="relative z-10 w-full h-full flex flex-col">
                <h2 className={cn("text-xl text-[#B95521] font-extrabold tracking-[0.2px] pb-[1px] m-0 leading-none text-left mb-4")} style={{ fontFamily: "'Inter', sans-serif" }}>🎯 Nova Meta</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                  {renderFormFields(
                    selectedParentId, setSelectedParentId,
                    nomeMeta, setNomeMeta,
                    icone, setIcone,
                    valorObjetivo, (v) => setValorObjetivo(v),
                    valorMensal, (v) => setValorMensal(v),
                    dataLimite, setDataLimite,
                    isCalendarOpen, setIsCalendarOpen,
                    showEmojiPicker, setShowEmojiPicker,
                    validationErrors, setValidationErrors,
                    ""
                  )}
                  <Button
                    type={isExpired ? "button" : "submit"}
                    onClick={isExpired ? handleBlockedClick : undefined}
                    className={cn(
                      "w-full rounded-xl btn-3d font-extrabold tracking-[0.5px] text-white border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] text-lg flex items-center justify-center",
                      "h-11 text-lg",
                      isExpired && "opacity-80"
                    )}
                    style={{ "--cor-topo": "#EA580C", "--cor-base": "#C2410C", fontFamily: "'Inter', sans-serif" } as any}
                    disabled={!isExpired && loadingForm}
                  >
                    {loadingForm && !isExpired ? "Criando..." : "Criar Meta"}
                    {isExpired && <span className="ml-1.5 text-base">🔒</span>}
                  </Button>
                </form>
              </div>
            </Card>

            {/* Metas List */}
            <div className="mt-2">
              <h2 className="text-xl font-extrabold text-[#B95521] mb-3 px-0.5">🎯 Minhas Metas</h2>
              <div className="max-h-[560px] overflow-y-auto no-scrollbar px-1 py-1 -mx-1">
                {renderGroupedMetas(false)}
              </div>
            </div>

            {/* Summary Card (Mobile) */}
            {calculatedMetas.length > 0 && (
              <div className="mt-2 py-6 px-[18px] shadow-sm rounded-[24px] border border-transparent" style={{ background: "linear-gradient(135deg, #fffaf5 0%, #fdf7ef 100%)", borderColor: "rgba(234, 88, 12, 0.08)", boxShadow: "0 4px 12px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.03)" }}>
                <h3 className="text-sm font-black text-[#C2410C] uppercase tracking-widest mb-4">📊 Resumo das Metas</h3>
                <div className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-6">
                  {renderSummaryItem("🎯", "Metas Ativas", stats.ativas.toString())}
                  {renderSummaryItem("🏆", "Concluídas", stats.concluidas.toString(), true)}
                  {renderSummaryItem("💰", "Total Objetivos", formatCurrency(stats.totalObjetivo))}
                  {renderSummaryItem("📈", "Total Realizado", formatCurrency(stats.totalRealizado), true)}
                </div>
                {/* Progress bar */}
                <div className="mt-6">
                  <div className="flex justify-between mb-1">
                    <span className="text-[11px] font-semibold text-[#C2410C] capitalize tracking-wide opacity-90">Progresso Geral</span>
                    <span className={cn("font-black text-slate-700", isMobile ? "text-[12px]" : "text-sm")}>{stats.progressoGeral.toFixed(1)}%</span>
                  </div>
                  <div className="w-full h-3.5 bg-[#FFF0E5] rounded-full overflow-hidden border border-[#EA580C]/30 shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ 
                        width: `${stats.progressoGeral}%`, 
                        background: "linear-gradient(180deg, #FB923C 0%, #EA580C 100%)",
                        boxShadow: "inset 0 1px 1px rgba(255,255,255,0.3), inset 0 -1px 1px rgba(0,0,0,0.15)"
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Próxima Conquista (Mobile) */}
            {proximaConquista && renderProximaConquista()}

            {/* Chart (Mobile) */}
            {calculatedMetas.length > 0 && renderChart()}
          </div>
        ) : (
          /* ==================== DESKTOP LAYOUT ==================== */
          <>
            {/* Desktop Summary Indicators — 4 Minicards Soft 3D Premium */}
            {calculatedMetas.length > 0 && (
              <div className="hidden lg:grid grid-cols-4 gap-4 mb-7">
                {/* 1. Metas Ativas — Pêssego suave */}
                <div
                  className="rounded-[18px] px-5 py-4 flex items-center gap-3.5 transition-all duration-200 hover:-translate-y-[2px]"
                  style={{
                    background: "linear-gradient(135deg, #FFF5ED 0%, #FFFFFF 100%)",
                    border: "1px solid #F6E0CE",
                    boxShadow: "0 4px 12px -4px rgba(234, 88, 12, 0.09), 0 1px 3px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
                  }}
                >
                  <div className="w-11 h-11 rounded-[13px] bg-[#FFEBD9]/80 border border-[#F6E0CE] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <span className="text-[22px] leading-none">🎯</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#C2410C] leading-none mb-1.5">
                      Metas Ativas
                    </span>
                    <span className="text-[23px] font-extrabold text-[#263548] tracking-tight leading-none tabular-nums">
                      {stats.ativas}
                    </span>
                  </div>
                </div>

                {/* 2. Total Objetivos — Amarelo/dourado muito claro */}
                <div
                  className="rounded-[18px] px-5 py-4 flex items-center gap-3.5 transition-all duration-200 hover:-translate-y-[2px]"
                  style={{
                    background: "linear-gradient(135deg, #FFF9E6 0%, #FFFFFF 100%)",
                    border: "1px solid #F3E5B5",
                    boxShadow: "0 4px 12px -4px rgba(217, 119, 6, 0.09), 0 1px 3px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
                  }}
                >
                  <div className="w-11 h-11 rounded-[13px] bg-[#FEF0C3]/85 border border-[#F3E5B5] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <span className="text-[22px] leading-none">💰</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#B47612] leading-none mb-1.5">
                      Total Objetivos
                    </span>
                    <span className="text-[21px] font-extrabold text-[#263548] tracking-tight leading-none tabular-nums truncate">
                      {formatCurrency(stats.totalObjetivo)}
                    </span>
                  </div>
                </div>

                {/* 3. Total Realizado — Laranja pastel ultrassuave */}
                <div
                  className="rounded-[18px] px-5 py-4 flex items-center gap-3.5 transition-all duration-200 hover:-translate-y-[2px]"
                  style={{
                    background: "linear-gradient(135deg, #FFF7F2 0%, #FFFFFF 100%)",
                    border: "1px solid #F5E2D3",
                    boxShadow: "0 4px 12px -4px rgba(234, 88, 12, 0.08), 0 1px 3px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
                  }}
                >
                  <div className="w-11 h-11 rounded-[13px] bg-[#FFF0E4]/85 border border-[#F5E2D3] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <span className="text-[22px] leading-none">📈</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#C2410C] leading-none mb-1.5">
                      Total Realizado
                    </span>
                    <span className="text-[21px] font-extrabold text-[#263548] tracking-tight leading-none tabular-nums truncate">
                      {formatCurrency(stats.totalRealizado)}
                    </span>
                  </div>
                </div>

                {/* 4. Progresso — Verde muito claro */}
                <div
                  className="rounded-[18px] px-5 py-4 flex items-center gap-3.5 transition-all duration-200 hover:-translate-y-[2px]"
                  style={{
                    background: "linear-gradient(135deg, #EAF9F1 0%, #FFFFFF 100%)",
                    border: "1px solid #C8ECDA",
                    boxShadow: "0 4px 12px -4px rgba(21, 155, 112, 0.10), 0 1px 3px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
                  }}
                >
                  <div className="w-11 h-11 rounded-[13px] bg-[#D5F3E3]/85 border border-[#C8ECDA] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <DynamicIcon name="Percent" className="h-5 w-5 text-[#159B70]" strokeWidth={2.8} />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#158B65] leading-none mb-1.5">
                      Progresso
                    </span>
                    <span className="text-[23px] font-extrabold text-[#263548] tracking-tight leading-none tabular-nums">
                      {stats.progressoGeral.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className={cn("grid gap-6 lg:mb-8", "grid-cols-1 lg:grid-cols-[0.83fr_1.67fr]")}>
              {/* Form */}
              <div className="h-full">
                <Card className="nova-meta-desktop-card px-6 py-3 rounded-[22px] bg-white border border-[#EFE6DE] shadow-[0_2px_12px_rgba(15,23,42,0.04)] h-full flex flex-col">
                  <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[#F5ECE4]">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[22px] leading-none">🎯</span>
                      <h2 className="text-[21px] font-extrabold text-[#C2410C] tracking-[-0.015em] leading-none">
                        Nova Meta
                      </h2>
                    </div>
                  </div>
                  <form id="meta-form" onSubmit={handleSubmit} className="flex flex-col flex-1 gap-[16px]">
                    {renderFormFields(
                      selectedParentId, setSelectedParentId,
                      nomeMeta, setNomeMeta,
                      icone, setIcone,
                      valorObjetivo, (v) => setValorObjetivo(v),
                      valorMensal, (v) => setValorMensal(v),
                      dataLimite, setDataLimite,
                      isCalendarOpen, setIsCalendarOpen,
                      showEmojiPicker, setShowEmojiPicker,
                      validationErrors, setValidationErrors,
                      ""
                    )}
                    <div className="mt-auto pt-0.5 mb-3">
                      <Button
                        type={isExpired ? "button" : "submit"}
                        onClick={isExpired ? handleBlockedClick : undefined}
                        className={cn(
                          "w-full rounded-xl btn-3d font-extrabold tracking-[0.5px] text-white border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] text-lg flex items-center justify-center h-11 lg:h-12",
                          isExpired && "opacity-80"
                        )}
                        style={{ "--cor-topo": "#EA580C", "--cor-base": "#C2410C", fontFamily: "'Inter', sans-serif" } as any}
                        disabled={!isExpired && loadingForm}
                      >
                        {loadingForm && !isExpired ? "Criando..." : "Criar Meta"}
                        {isExpired && <span className="ml-1.5 text-base">🔒</span>}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>

              {/* Metas List */}
              <div className="h-full min-w-0">
                <Card className="px-6 py-3 rounded-[22px] bg-white border border-[#EFE6DE] shadow-[0_2px_12px_rgba(15,23,42,0.04)] text-card-foreground h-full flex flex-col">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#F5ECE4]">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[22px] leading-none">🎯</span>
                      <h2 className="text-[21px] font-extrabold text-[#C2410C] tracking-[-0.015em] leading-none">
                        Minhas Metas
                      </h2>
                    </div>
                  </div>
                  <div className="lg:max-h-[460px] lg:overflow-y-auto no-scrollbar flex-1">
                    {renderGroupedMetas(true)}
                  </div>
                </Card>
              </div>
            </div>

            {/* Bottom row: Próxima Conquista + Chart */}
            {calculatedMetas.length > 0 && (
              <div className={cn("grid gap-8 lg:mb-[40px]", proximaConquista ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1")}>
                {proximaConquista && renderProximaConquista()}
                {renderChart()}
              </div>
            )}
          </>
        )}
      </main>

      {/* Edit Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={(open) => { if (!open) { setIsEditModalOpen(false); setEditingMeta(null); } }}>
        <DialogContent
          aria-describedby={undefined}
          className={cn(
            isMobile ? "dialog-mobile w-[99%] max-w-[99%] !rounded-[22px] !px-4 !pb-3" : "sm:max-w-[425px] !rounded-[22px] !pb-4"
          )}
          style={{
            background: "linear-gradient(135deg, #f8fafc 0%, #fff7ed 100%)",
            backgroundBlendMode: "soft-light",
            backdropFilter: "blur(6px)",
            outline: "1px solid rgba(234, 88, 12, 0.12)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -8px 20px rgba(0,0,0,0.03), inset 0 0 18px rgba(234, 88, 12, 0.12)"
          }}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogHeader className={cn(isMobile ? "mt-[5px]" : "-mt-4")}>
            <DialogTitle className={cn("flex items-center justify-center gap-2 w-full font-extrabold text-[#B95521]", !isMobile && "text-xl")}>
              <span>🎯</span>
              <span>Editar Meta</span>
            </DialogTitle>
          </DialogHeader>
          <div className={cn("space-y-4", isMobile ? "pb-2" : "pb-2")}>
            {renderFormFields(
              editSelectedParentId, setEditSelectedParentId,
              editNomeMeta, setEditNomeMeta,
              editIcone, setEditIcone,
              editValorObjetivo, (v) => setEditValorObjetivo(v),
              editValorMensal, (v) => setEditValorMensal(v),
              editDataLimite, setEditDataLimite,
              isEditCalendarOpen, setIsEditCalendarOpen,
              showEditEmojiPicker, setShowEditEmojiPicker,
              editValidationErrors, setEditValidationErrors,
              "edit"
            )}
            <Button
              type="button"
              onClick={handleEditSubmit}
              className={cn(
                "w-full rounded-xl btn-3d font-extrabold tracking-[0.5px] text-white border-none transition-all active:scale-95 text-lg flex items-center justify-center",
                isMobile ? "h-11 !shadow-none mt-2" : "h-11 shadow-[0_2px_4px_rgba(0,0,0,0.05)] mt-2"
              )}
              style={{ "--cor-topo": "#EA580C", "--cor-base": "#C2410C", fontFamily: "'Inter', sans-serif" } as any}
              disabled={updateMetaMutation.isPending}
            >
              {updateMetaMutation.isPending ? "Atualizando..." : "Atualizar Meta"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <AlertDialog open={isConfirmDeleteOpen} onOpenChange={setIsConfirmDeleteOpen}>
        <AlertDialogContent
          className={cn(
            isMobile ? "dialog-mobile w-[99%] max-w-[99%] !px-4 p-4 !pb-4 min-h-[180px] !rounded-[22px] shadow-none border-none" : "sm:max-w-[400px] !pb-4 !rounded-[22px] shadow-none border-none"
          )}
          style={{
            background: "linear-gradient(135deg, #ffffff 0%, #f9fafb 100%)",
            backgroundBlendMode: "soft-light",
            backdropFilter: "blur(6px)",
            border: "1px solid rgba(0,0,0,0.06)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -8px 20px rgba(0,0,0,0.02), 0 20px 25px -5px rgba(0, 0, 0, 0.1)"
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center justify-center gap-2 text-xl font-black">
              <DynamicIcon name="Trash2" className="h-6 w-6 text-destructive" />
              Excluir Meta
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center">
              {deleteHasDependencies
                ? <>A meta será excluída, mas a subcategoria <span className="font-bold text-foreground">"{metaToDelete?.subcategoria?.nome}"</span> será mantida porque existem lançamentos vinculados a ela.</>
                : <>A meta <span className="font-bold text-foreground">"{metaToDelete?.subcategoria?.nome}"</span> e a subcategoria correspondente serão excluídas.</>
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter
            className={cn(
              "flex flex-col sm:flex-row justify-center gap-2",
              isMobile && "flex-row items-center justify-between"
            )}
          >
            <AlertDialogCancel
              className={cn(
                "flex-1 rounded-xl btn-3d font-black !text-[#1E40AF] border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] text-lg mt-0 h-11",
                isMobile && "h-11 text-lg"
              )}
              style={{ "--cor-topo": "#E0E7FF", "--cor-base": "#C7D2FE" } as any}
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteMetaMutation.isPending}
              className={cn(
                "flex-1 rounded-2xl btn-3d font-black text-white border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] text-lg h-11",
                isMobile && "h-12 text-lg"
              )}
              style={{ "--cor-topo": "#FF6B6B", "--cor-base": "#E54D4D" } as any}
            >
              {deleteMetaMutation.isPending ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Footer isMobile={isMobile} user={user} className={cn(isMobile ? "mt-0 mb-2 bg-transparent" : "mt-8")} />
    </div>
  );

  // ==================== RENDER HELPERS ====================

  function renderGroupedMetas(isDesktopGrid: boolean) {
    if (calculatedMetas.length === 0) {
      return (
        <p className="text-muted-foreground text-center py-12 bg-white/50 rounded-2xl border border-dashed border-gray-200">
          Nenhuma meta cadastrada ainda.
        </p>
      );
    }

    const listClass = isDesktopGrid
      ? "grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start pt-0.5 pb-1 px-0.5"
      : "space-y-3";

    return (
      <div className={cn(isDesktopGrid ? "space-y-5" : "space-y-4")}>
        {metasEmAndamento.length > 0 && (
          <div className={cn(isDesktopGrid ? "space-y-3" : "space-y-2.5")}>
            <div className="flex items-center gap-2 px-0.5">
              <span className={cn(
                "font-bold uppercase tracking-wider text-[#C2410C]",
                isDesktopGrid ? "text-[11.5px] tracking-[0.08em]" : "text-[12px]"
              )}>
                Metas em andamento
              </span>
              <span className="inline-flex items-center justify-center min-w-[20px] h-[18px] px-1.5 rounded-full border text-[11px] font-bold tabular-nums leading-none bg-[#FFF5EE] border-[#F5DEC9] text-[#C2410C]">
                {metasEmAndamento.length}
              </span>
            </div>
            <div className={listClass}>
              {metasEmAndamento.map((meta) => isDesktopGrid ? renderDesktopMetaCard(meta) : renderMetaCard(meta))}
            </div>
          </div>
        )}

        {metasAlcancadas.length > 0 && (
          <div className={cn(
            isDesktopGrid ? "space-y-3" : "space-y-2.5",
            metasEmAndamento.length > 0 && "pt-4 border-t border-[#F3EAE2]"
          )}>
            <div className="flex items-center gap-2 px-0.5">
              <span className={cn(
                "font-bold uppercase tracking-wider text-[#C2410C]",
                isDesktopGrid ? "text-[11.5px] tracking-[0.08em]" : "text-[12px]"
              )}>
                Metas alcançadas
              </span>
              <span className="inline-flex items-center justify-center min-w-[20px] h-[18px] px-1.5 rounded-full border text-[11px] font-bold tabular-nums leading-none bg-[#FFF5EE] border-[#F5DEC9] text-[#C2410C]">
                {metasAlcancadas.length}
              </span>
            </div>
            <div className={listClass}>
              {metasAlcancadas.map((meta) => isDesktopGrid ? renderDesktopMetaCard(meta) : renderMetaCard(meta))}
            </div>
          </div>
        )}
      </div>
    );
  }

  function renderDesktopMetaCard(meta: typeof calculatedMetas[0]) {
    const catName = meta.subcategoria?.nome || "Meta";
    const catIcon = meta.subcategoria?.icone || "🎯";
    const parentName = meta.parentCat?.nome || "";

    return (
      <div
        key={meta.id}
        className="relative group overflow-hidden transition-all duration-200 hover:-translate-y-[2px] p-4 rounded-[16px] h-fit"
        style={{
          background: meta.concluida
            ? "linear-gradient(180deg, #FFFFFF 0%, #F5FCF8 100%)"
            : "linear-gradient(180deg, #FFFFFF 0%, #FFF9F5 100%)",
          border: meta.concluida ? "1px solid #CBEAD9" : "1px solid #F3E2D4",
          boxShadow: meta.concluida
            ? "0 3px 10px -3px rgba(21, 155, 112, 0.10), 0 1px 3px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.98)"
            : "0 3px 10px -3px rgba(234, 88, 12, 0.08), 0 1px 3px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
        }}
      >
        {/* 4.1 Cabeçalho da Meta */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              className={cn(
                "flex items-center justify-center shrink-0 h-9 w-9 rounded-[11px] border",
                meta.concluida
                  ? "bg-[#E5F7EE] border-[#C8ECDA]"
                  : "bg-[#FFF5ED] border-[#F5E0CE]"
              )}
            >
              <DynamicIcon name={catIcon} className="h-[22px] w-[22px] text-[21px] leading-none" />
            </div>
            <div className="flex flex-col min-w-0">
              <h3 className="font-bold text-[#263548] leading-tight text-[15.5px] truncate">
                {catName}
              </h3>
              {parentName && (
                <p className="text-[12px] text-[#8995A5] font-medium leading-tight mt-0.5 truncate">
                  {parentName}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              size="icon"
              onClick={(e) => { e.stopPropagation(); handleEditClick(meta); }}
              className="p-0 flex items-center justify-center rounded-[10px] transition-all active:scale-95 flex-shrink-0 !opacity-100 bg-[#EFF6FD] hover:bg-[#E1EFFB] border border-[#D5E3F2] shadow-[0_1px_2px_rgba(40,126,209,0.08),inset_0_1px_0_rgba(255,255,255,0.85)] h-8 w-8"
              title="Editar meta"
              aria-label="Editar meta"
            >
              <DynamicIcon name="Pencil" className="text-[#287ED1] h-[14px] w-[14px]" strokeWidth={2.3} />
            </Button>
            <Button
              type="button"
              size="icon"
              onClick={(e) => { e.stopPropagation(); handleDeleteClick(meta); }}
              className="p-0 flex items-center justify-center rounded-[10px] transition-all active:scale-95 flex-shrink-0 !opacity-100 bg-[#FFF0F1] hover:bg-[#FFE3E6] border border-[#F4CDD2] shadow-[0_1px_2px_rgba(217,67,77,0.08),inset_0_1px_0_rgba(255,255,255,0.85)] h-8 w-8"
              title="Excluir meta"
              aria-label="Excluir meta"
            >
              <DynamicIcon name="Trash2" className="text-[#D9434D] h-[14px] w-[14px]" strokeWidth={2.3} />
            </Button>
          </div>
        </div>

        {/* 4.2 Valor Acumulado (espaço vertical do rótulo preservado sem deslocamento) */}
        <div className="flex flex-col mb-2.5">
          <span className="block h-[10px] mb-1" aria-hidden="true" />
          <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5">
            <span className="inline-flex items-baseline gap-[3px] leading-none tabular-nums">
              <span
                className={cn(
                  "text-[15px] font-semibold leading-none",
                  meta.concluida ? "text-[#3B9E7B]" : "text-[#DC6B32]"
                )}
              >
                R$
              </span>
              <span
                className={cn(
                  "font-extrabold tracking-tight text-[22px] leading-none",
                  meta.concluida ? "text-[#159B70]" : "text-[#C2410C]"
                )}
              >
                {formatCurrency(meta.realizado).replace(/R\$\s?/i, "").trim()}
              </span>
            </span>
            <span className="text-[12.5px] font-medium text-[#8995A5] leading-none tabular-nums">
              de {formatCurrency(meta.valor_objetivo)}
            </span>
          </div>
        </div>

        {/* 4.3 Barra de Progresso — Soft 3D Inset */}
        <div
          className="w-full h-[10px] rounded-full overflow-hidden mb-1.5"
          style={{
            background: "linear-gradient(180deg, #E9EDF2 0%, #F5F7F9 100%)",
            border: "1px solid #E0E5EC",
            boxShadow:
              "inset 0 1.5px 3px rgba(15, 23, 42, 0.08), inset 0 -1px 1.5px rgba(255, 255, 255, 0.85)",
          }}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${meta.percentual}%`,
              background: "linear-gradient(180deg, #F97316 0%, #EA580C 52%, #C2410C 100%)",
              boxShadow:
                meta.percentual > 0
                  ? "inset 0 1px 1px rgba(255, 255, 255, 0.35), inset 0 -1px 1.5px rgba(154, 52, 18, 0.28), 0 1px 2px rgba(194, 65, 12, 0.22)"
                  : "none",
              transition: "width 600ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 min-h-[18px]">
          {meta.concluida ? (
            <span className="inline-flex items-center gap-[5px] text-[12.5px] font-bold text-[#159B70] leading-tight">
              <CheckCircle2 className="h-[15px] w-[15px] text-[#159B70] shrink-0" strokeWidth={2.4} />
              <span>Meta alcançada!</span>
            </span>
          ) : (
            <>
              <span className="text-[12.5px] font-bold text-[#C2410C] tabular-nums leading-none">
                {meta.percentual.toFixed(1).replace(".", ",")}%
              </span>
              <span className="text-[12px] font-medium text-[#8995A5] tabular-nums leading-none">
                Faltam {formatCurrency(meta.restante)}
              </span>
            </>
          )}
        </div>

        {/* 4.4 Rodapé do Cartão */}
        <div className="flex items-center justify-between gap-2 pt-2.5 mt-2.5 border-t border-[#F4ECE6]">
          <div className="flex flex-col leading-tight min-w-0">
            <span className="text-[12.5px] font-bold text-[#263548] tabular-nums truncate">
              {formatCurrency(meta.valor_mensal)}/mês
            </span>
            <span className="text-[10.5px] font-normal text-[#8995A5] tabular-nums truncate">
              {meta.realizadoMensal > 0 && !meta.concluida
                ? `Real: ${formatCurrency(meta.realizadoMensal)}/mês`
                : "Aporte mensal"}
            </span>
          </div>

          <div className="text-right shrink-0">
            {meta.data_limite ? (
              <div className="flex flex-col items-end leading-tight">
                <span className="text-[10.5px] font-normal text-[#8995A5]">Data limite</span>
                <span className="text-[12px] font-bold text-[#526174] uppercase">
                  {format(new Date(meta.data_limite + "T12:00:00"), "MMM/yyyy", { locale: ptBR })}
                </span>
                {meta.ritmoSuficiente !== null && !meta.concluida && (
                  <span className={cn("text-[10px] font-semibold mt-0.5", meta.ritmoSuficiente ? "text-[#159B70]" : "text-amber-600")}>
                    {meta.ritmoSuficiente ? "Ritmo ok" : `Precisa ${formatCurrency(meta.valorMensalNecessario || 0)}/mês`}
                  </span>
                )}
              </div>
            ) : (
              meta.previsaoRestante && !meta.concluida && (
                <div className="flex flex-col items-end leading-tight">
                  <span className="text-[10.5px] font-normal text-[#8995A5]">Previsão</span>
                  <span className="text-[12px] font-bold text-[#526174] uppercase">
                    {format(meta.previsaoRestante, "MMM/yyyy", { locale: ptBR })}
                  </span>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  function renderMetaCard(meta: typeof calculatedMetas[0]) {
    const catName = meta.subcategoria?.nome || "Meta";
    const catIcon = meta.subcategoria?.icone || "🎯";
    const parentName = meta.parentCat?.nome || "";

    return (
      <div
        key={meta.id}
        onClick={() => { if (isMobile) handleEditClick(meta); }}
        className="relative group overflow-hidden transition-all duration-200 py-3 px-3.5 rounded-[16px] cursor-pointer active:scale-[0.985] h-fit"
        style={{
          background: meta.concluida
            ? "linear-gradient(180deg, #FFFFFF 0%, #F5FCF8 100%)"
            : "linear-gradient(180deg, #FFFFFF 0%, #FFF9F5 100%)",
          border: meta.concluida ? "1px solid #CBEAD9" : "1px solid #F3E2D4",
          boxShadow: meta.concluida
            ? "0 4px 14px -4px rgba(21, 155, 112, 0.10), 0 1px 3px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 1), inset 0 -1px 0 rgba(203, 234, 217, 0.45)"
            : "0 4px 14px -4px rgba(234, 88, 12, 0.09), 0 1px 3px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 1), inset 0 -1px 0 rgba(243, 226, 212, 0.45)",
        }}
      >
        {/* Top: Icon, Name, Category + Edit & Delete buttons */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="flex items-center justify-center shrink-0 h-8 w-8">
              <DynamicIcon name={catIcon} className="h-7 w-7 text-[25px] leading-none" />
            </div>
            <div className="flex flex-col min-w-0">
              <h3 className="font-bold text-[#263548] leading-tight text-[15.5px] sm:text-[16px] truncate">
                {catName}
              </h3>
              {parentName && (
                <p className="text-[12px] text-[#8995A5] font-medium leading-none mt-[2px] truncate">
                  {parentName}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              size="icon"
              onClick={(e) => { e.stopPropagation(); handleEditClick(meta); }}
              className="p-0 flex items-center justify-center rounded-[10px] transition-all active:scale-95 flex-shrink-0 !opacity-100 bg-[#EFF6FD] hover:bg-[#E1EFFB] border border-[#D5E3F2] shadow-[0_1px_2px_rgba(40,126,209,0.08),inset_0_1px_0_rgba(255,255,255,0.85)] h-8 w-8"
              title="Editar meta"
              aria-label="Editar meta"
            >
              <DynamicIcon name="Pencil" className="text-[#287ED1] h-[14px] w-[14px]" strokeWidth={2.3} />
            </Button>
            <Button
              type="button"
              size="icon"
              onClick={(e) => { e.stopPropagation(); handleDeleteClick(meta); }}
              className="p-0 flex items-center justify-center rounded-[10px] transition-all active:scale-95 flex-shrink-0 !opacity-100 bg-[#FFF0F1] hover:bg-[#FFE3E6] border border-[#F4CDD2] shadow-[0_1px_2px_rgba(217,67,77,0.08),inset_0_1px_0_rgba(255,255,255,0.85)] h-8 w-8"
              title="Excluir meta"
              aria-label="Excluir meta"
            >
              <DynamicIcon name="Trash2" className="text-[#D9434D] h-[14px] w-[14px]" strokeWidth={2.3} />
            </Button>
          </div>
        </div>

        {/* Values + Progress */}
        <div className="flex flex-col">
          {/* Realizado + Objetivo na mesma linha compacta */}
          <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 mb-2">
            <span className="inline-flex items-baseline gap-[3px] leading-none tabular-nums">
              <span
                className={cn(
                  "text-[16px] font-semibold leading-none",
                  meta.concluida ? "text-[#3B9E7B]" : "text-[#DC6B32]"
                )}
              >
                R$
              </span>
              <span
                className={cn(
                  "font-bold tracking-tight text-[22px] sm:text-[23px] leading-none",
                  meta.concluida ? "text-[#159B70]" : "text-[#C2410C]"
                )}
              >
                {formatCurrency(meta.realizado).replace(/R\$\s?/i, "").trim()}
              </span>
            </span>
            <span className="text-[12px] font-normal text-[#8995A5] leading-none tabular-nums">
              de {formatCurrency(meta.valor_objetivo)}
            </span>
          </div>

          {/* Progress bar — Soft 3D Inset (padrão desktop) */}
          <div
            className="w-full h-[10px] rounded-full overflow-hidden mb-1.5"
            style={{
              background: "linear-gradient(180deg, #E9EDF2 0%, #F5F7F9 100%)",
              border: "1px solid #E0E5EC",
              boxShadow:
                "inset 0 1.5px 3px rgba(15, 23, 42, 0.08), inset 0 -1px 1.5px rgba(255, 255, 255, 0.85)",
            }}
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${meta.percentual}%`,
                background: "linear-gradient(180deg, #F97316 0%, #EA580C 52%, #C2410C 100%)",
                boxShadow:
                  meta.percentual > 0
                    ? "inset 0 1px 1px rgba(255, 255, 255, 0.35), inset 0 -1px 1.5px rgba(154, 52, 18, 0.28), 0 1px 2px rgba(194, 65, 12, 0.22)"
                    : "none",
                transition: "width 600ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            />
          </div>

          {/* Progress info */}
          <div className="flex items-center justify-between gap-2 min-h-[18px]">
            {meta.concluida ? (
              <span className="inline-flex items-center gap-[5px] text-[12.5px] font-bold text-[#159B70] leading-tight">
                <CheckCircle2 className="h-[15px] w-[15px] text-[#159B70] shrink-0" strokeWidth={2.4} />
                <span>Meta alcançada!</span>
              </span>
            ) : (
              <>
                <span className="text-[12.5px] font-bold text-[#C2410C] tabular-nums leading-none">
                  {meta.percentual.toFixed(1)}%
                </span>
                <span className="text-[12px] font-medium text-[#8995A5] tabular-nums leading-none">
                  Faltam {formatCurrency(meta.restante)}
                </span>
              </>
            )}
          </div>

          {/* Bottom info: Planejamento mensal e previsão */}
          <div className="flex items-center justify-between gap-2 pt-2 mt-2 border-t border-[#F4ECE6]">
            <div className="flex flex-col leading-tight min-w-0">
              <span className="text-[12.5px] font-bold text-[#263548] tabular-nums truncate">
                {formatCurrency(meta.valor_mensal)}/mês
              </span>
              <span className="text-[10.5px] font-normal text-[#8995A5] tabular-nums truncate">
                {meta.realizadoMensal > 0 && !meta.concluida
                  ? `Real: ${formatCurrency(meta.realizadoMensal)}/mês`
                  : "Aporte mensal"}
              </span>
            </div>

            <div className="text-right shrink-0">
              {meta.data_limite ? (
                <div className="flex flex-col items-end leading-tight">
                  <span className="text-[11px] font-normal text-[#8995A5]">
                    Limite:{" "}
                    <strong className="font-semibold text-[#526174] uppercase">
                      {format(new Date(meta.data_limite + "T12:00:00"), "MMM/yyyy", { locale: ptBR })}
                    </strong>
                  </span>
                  {meta.ritmoSuficiente !== null && !meta.concluida && (
                    <span className={cn("text-[10.5px] font-medium mt-0.5", meta.ritmoSuficiente ? "text-[#159B70]" : "text-amber-600")}>
                      {meta.ritmoSuficiente ? "Ritmo ok" : `Precisa ${formatCurrency(meta.valorMensalNecessario || 0)}/mês`}
                    </span>
                  )}
                </div>
              ) : (
                meta.previsaoRestante && !meta.concluida && (
                  <span className="text-[11px] font-normal text-[#8995A5] leading-tight">
                    Previsão:{" "}
                    <strong className="font-semibold text-[#526174] uppercase">
                      {format(meta.previsaoRestante, "MMM/yyyy", { locale: ptBR })}
                    </strong>
                  </span>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderSummaryItem(icon: string, label: string, value: string, _isRightColumn = false) {
    const isCurrency = value.includes("R$");
    const currencyPrefix = isCurrency ? (isMobile ? "" : "R$") : "";
    const currencyValue = isCurrency ? value.replace("R$", "").trim() : value;

    return (
      <div className="flex justify-start">
        <div className="flex items-start gap-2 text-left">
          <DynamicIcon name={icon} className={cn("leading-none mt-0.5", isMobile ? "text-[22px] h-[22px] w-[22px]" : "h-6 w-6 text-[24px]")} style={{ color: accentColor }} strokeWidth={3} />
          <div className="flex flex-col items-start">
            <h4 className={cn("font-semibold capitalize tracking-wide leading-tight opacity-90 whitespace-nowrap mb-0.5", isMobile ? "text-[11px]" : "text-[12px]")} style={{ color: accentColor }}>{label}</h4>
            <p className="text-base font-bold text-slate-700 tracking-tight leading-none flex items-baseline gap-1">
              {isCurrency ? (
                <>
                  {currencyPrefix && <span className="text-[14px] font-medium" style={{ color: accentColor }}>{currencyPrefix}</span>}
                  <span className={cn(isMobile && "text-[15px]")}>{currencyValue}</span>
                </>
              ) : (
                <span className={cn(isMobile && "text-[15px]")}>{value}</span>
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  function renderDesktopSummaryItem(icon: string, label: string, value: string, hasBorder = false) {
    return (
      <div className={cn("flex items-center justify-start gap-4", hasBorder && "border-l border-slate-200 h-10 pl-6")}>
        <DynamicIcon name={icon} className="h-6 w-6 text-[24px] leading-none" style={{ color: accentColor }} strokeWidth={3} />
        <div className="flex flex-col">
          <h4 className="text-[10px] font-black uppercase tracking-[0.2em] mb-1 leading-none opacity-90" style={{ color: accentColor }}>{label}</h4>
          <p className="text-xl font-bold text-slate-700 tracking-tight leading-none">{value}</p>
        </div>
      </div>
    );
  }

  function renderProximaConquista() {
    if (!proximaConquista) return null;
    const catName = proximaConquista.subcategoria?.nome || "Meta";
    const catIcon = proximaConquista.subcategoria?.icone || "🎯";
    return (
      <Card 
        className="p-5 rounded-[24px] shadow-sm border-none mt-4 lg:mt-0" 
        style={{ 
          background: "linear-gradient(135deg, #f8fafc 0%, #fff7ed 100%)",
          backgroundBlendMode: "soft-light",
          backdropFilter: "blur(6px)",
          outline: "1px solid rgba(234, 88, 12, 0.12)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -8px 20px rgba(0,0,0,0.03), inset 0 0 18px rgba(234, 88, 12, 0.12)"
        }}
      >
        <h3 className="text-sm font-black text-[#C2410C] uppercase tracking-widest mb-3">🏆 Próxima Conquista</h3>
        <div className="flex items-center gap-3 mb-3">
          <DynamicIcon name={catIcon} className="h-9 w-9 text-[30px] leading-none" style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.15))" }} />
          <div>
            <p className="font-bold text-gray-800">{catName}</p>
            <p className="text-sm font-bold text-amber-700">{proximaConquista.percentual.toFixed(1)}% concluído</p>
          </div>
        </div>
        <div className="w-full h-2.5 bg-amber-100 rounded-full overflow-hidden mb-2">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${proximaConquista.percentual}%`, background: "linear-gradient(90deg, #F59E0B, #D97706)" }}
          />
        </div>
        <div className="flex justify-between text-xs font-bold text-amber-600">
          <span>Faltam {formatCurrency(proximaConquista.restante)}</span>
          {proximaConquista.previsaoRestante && (
            <span>📅 {format(proximaConquista.previsaoRestante, "MMM/yyyy", { locale: ptBR })}</span>
          )}
        </div>
      </Card>
    );
  }

  function renderChart() {
    if (chartData.length === 0 || stats.totalObjetivo === 0) return null;
    return (
      <Card className="p-5 rounded-[24px] shadow-sm border border-[rgba(0,0,0,0.06)] mt-4 lg:mt-0" style={{ background: "linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)" }}>
        <h3 className="text-sm font-black text-slate-600 uppercase tracking-widest mb-3">📊 Progresso Geral</h3>
        <div className="flex items-center justify-center">
          <div className="relative" style={{ width: 140, height: 140 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={65}
                  dataKey="value"
                  strokeWidth={0}
                  startAngle={90}
                  endAngle={-270}
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-black text-slate-700">{stats.progressoGeral.toFixed(0)}%</span>
            </div>
          </div>
        </div>
        <div className="flex justify-center gap-6 mt-3 text-xs font-bold">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ background: "#22c55e" }} />
            <span className="text-slate-600">Realizado</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ background: "#e2e8f0" }} />
            <span className="text-slate-600">Restante</span>
          </div>
        </div>
      </Card>
    );
  }
}

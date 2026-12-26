import React, { useState, useMemo, useEffect } from "react";
import { AppCategory } from "@/types/finance";
import { categories as defaultCategories } from "@/data/categories"; // Manter para referência, mas não para uso direto
import { CategoryForm } from "@/components/CategoryForm";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import Loading from "@/components/Loading";
import { Footer } from "@/components/Footer";
import { useIsMobile } from "@/hooks/use-mobile";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import DynamicIcon from "@/components/DynamicIcon";
import { EditCategoryModal } from "@/components/EditCategoryModal";
import { Card } from "@/components/ui/card";
import { Search, X, ShieldAlert, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn, getBorderClass } from "@/lib/utils";
import { useCategories, filterSelectableCategories } from "@/hooks/useCategories";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const CategoriesList = React.lazy(() => import("../components/CategoriesList").then(module => ({ default: module.default })));

// Helper function to build hierarchical categories
interface HierarchicalCategory extends AppCategory {
  subCategories?: HierarchicalCategory[];
}

const buildCategoryHierarchy = (flatCategories: AppCategory[]): HierarchicalCategory[] => {
  const categoriesMap = new Map<string, HierarchicalCategory>();
  const rootCategories: HierarchicalCategory[] = [];

  flatCategories.forEach(cat => {
    categoriesMap.set(cat.id, { ...cat, subCategories: [] });
  });

  flatCategories.forEach(cat => {
    if (cat.parent_id && categoriesMap.has(cat.parent_id)) {
      const parent = categoriesMap.get(cat.parent_id);
      if (parent) {
        parent.subCategories?.push(categoriesMap.get(cat.id)!);
      }
    } else {
      rootCategories.push(categoriesMap.get(cat.id)!);
    }
  });

  // Sort root categories and their sub-categories by name
  const sortCategories = (cats: HierarchicalCategory[]) => {
    cats.sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
    cats.forEach(cat => {
      if (cat.subCategories && cat.subCategories.length > 0) {
        sortCategories(cat.subCategories);
      }
    });
  };

  sortCategories(rootCategories);
  return rootCategories;
};

const toastDuration = 1000; // 1 segundo para todos os dispositivos
const toastSuccessStyle = { backgroundColor: '#FFFFFF', color: '#006000', border: '1px solid #E5FFE5' };
const toastErrorStyle = { backgroundColor: '#FFFFFF', color: '#FF2929', border: '1px solid #FFE5E5' };

const Categories = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [editingCategory, setEditingCategory] = useState<AppCategory | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false); // Novo estado para o modal
  const [formKey, setFormKey] = useState(0);
  const [searchTerm, setSearchTerm] = useState(""); // Estado para resetar o formulário
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [deleteBlockInfo, setDeleteBlockInfo] = useState<{
    category: AppCategory;
    summary: string;
    items: { count: number; label: string }[];
  } | null>(null);
  const isMobile = useIsMobile();
  const navigate = useNavigate();

  const { data: rawCategories = [], isLoading: isLoadingCategories } = useCategories(user?.id);

  const fetchedCategories = useMemo(() => {
    let cryptoAdded = false;
    let poupancaAdded = false;
    return filterSelectableCategories(rawCategories, undefined, { includeInactive: true })
      .filter(cat => {
        // Categorias e subcategorias criadas pelo usuário (user_id !== null) nunca são filtradas
        if (cat.user_id !== null) return true;

        const lowerNome = cat.nome.toLowerCase();
        
        // Filtro de Aportes
        if (lowerNome.includes("aportes") || lowerNome.includes("entrada de capital")) return false;

        // Filtro de Ações: remover dividendos e venda
        if (lowerNome.includes("ações") || lowerNome.includes("acoes")) {
          if (lowerNome.includes("dividendos") || lowerNome.includes("venda")) return false;
        }
        
        // Consolidação de Criptomoedas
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
        // Normalização padrão para Família
        if (cat.id === "familia_filhos") {
          return { ...cat, nome: "Família" };
        }
        const lowerNome = cat.nome.toLowerCase();
        // Normalização para Criptomoedas
        if (lowerNome.includes("criptomoedas") || lowerNome.includes("crypto") || lowerNome.includes("bitcoin")) {
          return { ...cat, nome: "Criptomoedas" };
        }
        // Normalização para Poupança
        if (lowerNome.includes("poupança") || lowerNome.includes("poupanca")) {
          return { ...cat, nome: "Poupança" };
        }
        return cat;
      });
  }, [rawCategories]);

  const allCategories = fetchedCategories;

  const hierarchicalCategories = useMemo(() => {
    const hierarchy = buildCategoryHierarchy(allCategories);
    return hierarchy;
  }, [allCategories]);

  // Mutation for adding a new category (now always a subcategory)
  const addCategoryMutation = useMutation({
    mutationFn: async (newCategory: Omit<TablesInsert<'categorias'>, 'id'>) => {
      if (!user?.id) throw new Error("User not authenticated.");
      if (!newCategory.parent_id) throw new Error("Subcategorias devem ter uma categoria principal."); // Validação adicionada
      const categoryToInsert = {
        ...newCategory,
        id: crypto.randomUUID(),
        user_id: user.id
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
      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
      toast.success("Subcategoria adicionada com sucesso ", { // Mensagem atualizada
        style: toastSuccessStyle,
        duration: toastDuration
      });
      if (data?.parent_id) {
        setSelectedCategoryId(data.parent_id);
      }
      setFormKey(prev => prev + 1); // Limpa o formulário após o sucesso
    },
    onError: (error) => {
      toast.error("Erro ao adicionar subcategoria", { description: error.message, duration: toastDuration, style: toastErrorStyle }); // Mensagem atualizada
    },
  });

  // Mutation for updating an existing user-owned subcategory only (global categories are immutable)
  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, updatedCategory }: { id: string; updatedCategory: TablesUpdate<'categorias'> }) => {
      if (!user?.id) throw new Error("User not authenticated.");
      if (!updatedCategory.parent_id) throw new Error("Subcategorias devem ter uma categoria principal.");

      const targetCategory = rawCategories.find((c) => c.id === id);
      if (targetCategory?.user_id === null) {
        throw new Error("Subcategorias globais do sistema não podem ser editadas.");
      }

      const { data, error } = await supabase
        .from("categorias")
        .update(updatedCategory)
        .eq("id", id)
        .eq("user_id", user.id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
      toast.success("Subcategoria atualizada!", {
        style: toastSuccessStyle,
        duration: toastDuration
      });
      setEditingCategory(null);
      setIsEditModalOpen(false);
    },
    onError: (error) => {
      toast.error("Erro ao atualizar subcategoria", { description: error.message, duration: toastDuration, style: toastErrorStyle });
    },
  });

  // Mutation for activating / deactivating any subcategory:
  // - Global subcategories (`user_id === null`): individual preference in `user_category_preferences`
  // - User-owned subcategories (`user_id === user.id`): `ativo` column in `categorias`
  const toggleCategoryActiveMutation = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      if (!user?.id) throw new Error("User not authenticated.");
      const targetCategory = rawCategories.find((c) => c.id === id);
      if (!targetCategory || targetCategory.parent_id === null) {
        throw new Error("Apenas subcategorias podem ser desativadas ou reativadas.");
      }

      if (targetCategory.user_id === null) {
        const { error } = await supabase
          .from("user_category_preferences")
          .upsert(
            {
              user_id: user.id,
              category_id: id,
              ativo,
            },
            { onConflict: "user_id,category_id" }
          );
        if (error) throw error;
        return { ativo };
      }

      const { error } = await supabase
        .from("categorias")
        .update({ ativo } as TablesUpdate<'categorias'>)
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) throw error;
      return { ativo };
    },
    onMutate: async ({ id, ativo }) => {
      await queryClient.cancelQueries({ queryKey: ["categories", user?.id] });
      const prevCategories = queryClient.getQueryData<AppCategory[]>(["categories", user?.id]);
      const prevEditing = editingCategory;

      if (prevCategories) {
        queryClient.setQueryData<AppCategory[]>(
          ["categories", user?.id],
          prevCategories.map((c) => (c.id === id ? { ...c, ativo } : c))
        );
      }

      setEditingCategory((prev) =>
        prev && prev.id === id ? { ...prev, ativo } : prev
      );

      return { prevCategories, prevEditing };
    },
    onSuccess: ({ ativo }) => {
      toast.success(ativo ? "Subcategoria reativada!" : "Subcategoria desativada!", {
        style: toastSuccessStyle,
        duration: toastDuration,
      });
    },
    onError: (error: any, _variables, context) => {
      if (context?.prevCategories) {
        queryClient.setQueryData(["categories", user?.id], context.prevCategories);
      }
      if (context?.prevEditing !== undefined) {
        setEditingCategory(context.prevEditing);
      }
      toast.error("Erro ao alterar status da subcategoria", {
        description: error.message,
        duration: toastDuration,
        style: toastErrorStyle,
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
    },
  });

  const buildReferenceItems = (refs: {
    despesas?: number;
    receitas?: number;
    metas?: number;
    orcamentos?: number;
    subcategorias?: number;
  }) => {
    const items: { count: number; label: string }[] = [];
    if ((refs.despesas || 0) > 0) items.push({ count: refs.despesas!, label: refs.despesas === 1 ? "despesa" : "despesas" });
    if ((refs.receitas || 0) > 0) items.push({ count: refs.receitas!, label: refs.receitas === 1 ? "receita" : "receitas" });
    if ((refs.orcamentos || 0) > 0) items.push({ count: refs.orcamentos!, label: refs.orcamentos === 1 ? "orçamento" : "orçamentos" });
    if ((refs.metas || 0) > 0) items.push({ count: refs.metas!, label: refs.metas === 1 ? "meta" : "metas" });
    if ((refs.subcategorias || 0) > 0) items.push({ count: refs.subcategorias!, label: refs.subcategorias === 1 ? "subcategoria" : "subcategorias" });
    return items;
  };

  const formatReferencesSummary = (refs: {
    despesas?: number;
    receitas?: number;
    metas?: number;
    orcamentos?: number;
    subcategorias?: number;
  }) => {
    const items = buildReferenceItems(refs);
    return items.map((i) => `${i.count} ${i.label}`).join(", ") || "lançamentos ou registros históricos vinculados";
  };

  // Mutation for safely deleting a user-owned subcategory only (transactional via RPC with fallback)
  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!user?.id) throw new Error("User not authenticated.");
      const categoryToDelete = rawCategories.find((c) => c.id === id);
      if (!categoryToDelete) {
        throw new Error("Subcategoria não encontrada.");
      }
      if (categoryToDelete.user_id === null) {
        throw new Error("Subcategorias globais do sistema não podem ser excluídas.");
      }
      if (categoryToDelete.parent_id === null) {
        throw new Error("Não é possível excluir uma categoria principal.");
      }

      // 1. Tenta exclusão atômica transacional no backend (elimina condição de corrida)
      const { data: rpcResult, error: rpcError } = await supabase.rpc(
        "delete_user_subcategory" as any,
        { p_category_id: id }
      );

      if (!rpcError && rpcResult && typeof rpcResult === "object") {
        const res = rpcResult as {
          deleted?: boolean;
          blocked?: boolean;
          references?: {
            despesas?: number;
            receitas?: number;
            metas?: number;
            orcamentos?: number;
            subcategorias?: number;
          };
        };
        if (res.blocked) {
          return {
            blocked: true as const,
            category: categoryToDelete,
            summary: formatReferencesSummary(res.references || {}),
            items: buildReferenceItems(res.references || {}),
          };
        }
        return { blocked: false as const };
      }

      // 2. Fallback caso a RPC ainda não tenha sido aplicada no banco remoto
      const [despRes, recRes, metasRes, orcRes, subRes] = await Promise.all([
        supabase.from("despesas").select("id", { count: "exact", head: true }).eq("categoria_id", id).eq("user_id", user.id),
        supabase.from("receitas").select("id", { count: "exact", head: true }).eq("tipo_receita_id", id).eq("user_id", user.id),
        supabase.from("metas").select("id", { count: "exact", head: true }).eq("categoria_id", id).eq("user_id", user.id),
        supabase.from("orcamentos").select("id", { count: "exact", head: true }).eq("categoria_id", id).eq("user_id", user.id),
        supabase.from("categorias").select("id", { count: "exact", head: true }).eq("parent_id", id).eq("user_id", user.id),
      ]);

      const refs = {
        despesas: despRes.count || 0,
        receitas: recRes.count || 0,
        metas: metasRes.count || 0,
        orcamentos: orcRes.count || 0,
        subcategorias: subRes.count || 0,
      };
      const total = refs.despesas + refs.receitas + refs.metas + refs.orcamentos + refs.subcategorias;

      if (total > 0) {
        return {
          blocked: true as const,
          category: categoryToDelete,
          summary: formatReferencesSummary(refs),
          items: buildReferenceItems(refs),
        };
      }

      const { error } = await supabase
        .from("categorias")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) {
        if ((error as any).code === "23503") {
          return {
            blocked: true as const,
            category: categoryToDelete,
            summary: "lançamentos ou registros históricos vinculados",
            items: [],
          };
        }
        throw error;
      }

      return { blocked: false as const };
    },
    onSuccess: (result) => {
      if (result?.blocked) {
        setDeleteBlockInfo({
          category: result.category,
          summary: result.summary,
          items: result.items,
        });
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
      setEditingCategory(null);
      setIsEditModalOpen(false);
      toast.success("Subcategoria removida!", {
        style: toastSuccessStyle,
        duration: toastDuration
      });
    },
    onError: (error) => {
      toast.error("Erro ao remover subcategoria", { description: error.message, duration: toastDuration, style: toastErrorStyle });
    },
  });

  const handleAddCategory = (category: Omit<AppCategory, "id" | "user_id" | "created_at">) => {
    addCategoryMutation.mutate({
      nome: category.nome,
      icone: category.icone,
      cor: category.cor,
      forma_pagamento: null,
      parent_id: category.parent_id,
    });
  };

  const handleUpdateCategory = (id: string, categoryData: Omit<AppCategory, "id" | "user_id" | "created_at">) => {
    updateCategoryMutation.mutate({
      id,
      updatedCategory: {
        nome: categoryData.nome,
        icone: categoryData.icone,
        cor: categoryData.cor,
        forma_pagamento: null,
        parent_id: categoryData.parent_id,
      },
    });
  };

  const handleDeleteCategory = (id: string) => {
    deleteCategoryMutation.mutate(id);
  };

  const handleToggleCategoryActive = (category: AppCategory) => {
    const nextAtivo = category.ativo === false;
    toggleCategoryActiveMutation.mutate({ id: category.id, ativo: nextAtivo });
  };

  const handleEditCategory = (category: AppCategory) => {
    if (category.user_id === null) {
      toast.info("Subcategorias globais não podem ser editadas. Você pode desativá-las individualmente.", { duration: toastDuration });
      setEditingCategory(null);
      setIsEditModalOpen(false);
      return;
    }
    if (category.parent_id === null) {
      toast.info("Edite apenas subcategorias. Para categorias principais, crie subcategorias.", { duration: toastDuration });
      setEditingCategory(null);
      setIsEditModalOpen(false);
      return;
    }
    setEditingCategory(category);
    setIsEditModalOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingCategory(null);
    setIsEditModalOpen(false);
  };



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

      {/* HEADER PREMIUM — FINTECH STYLE (CATEGORIAS THEME) */}
      {!isMobile && (
        <div className="relative h-[185px] w-full overflow-hidden bg-transparent">
          <div className="container-app relative z-10 pt-[28px] md:pt-[42px] flex justify-between items-start">
            <div>
              <div className="flex items-start gap-3">
                <Button
                  variant="ghost"
                  className="btn-3d btn-3d-icon p-2 rounded-xl flex items-center justify-center border-none cursor-pointer hover:scale-105 active:scale-95 transition-all h-auto w-auto mt-1"
                  style={{ "--cor-topo": "#FFFFFF", "--cor-base": "#F1F5F9" } as any}
                  onClick={() => navigate(-1)}
                >
                  <span className="text-xl">📚</span>
                </Button>
                <div className="flex flex-col">
                  <h1 className="text-2xl font-extrabold tracking-tight -mt-0.5 text-[#1e3a8a]">
                    Categorias
                  </h1>
                  <p className="text-[13px] font-medium text-[#64748B] mt-0.5">
                    Gerencie suas categorias e subcategorias
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-1 font-bold text-sm !text-[#1E6BCE] hover:opacity-80 transition-colors bg-transparent border-none outline-none focus:outline-none shadow-none mt-2 pr-4 cursor-pointer"
            >
              <DynamicIcon name="ArrowLeft" className="h-[18px] w-[18px]" strokeWidth={2.5} />
              Voltar
            </button>
          </div>
        </div>
      )}

      <main
        className={cn(
          "container-app relative z-20 space-y-6 flex-grow",
          isMobile ? "pt-[calc(4rem+env(safe-area-inset-top))] pb-0" : "-mt-16 pb-[40px]"
        )}
      >
        <div className={cn(
          "grid grid-cols-1 gap-4 items-stretch",
          !isMobile && "lg:grid-cols-[minmax(250px,22fr)_minmax(0,78fr)]"
        )}>
          <div className={cn("flex flex-col", isMobile ? "gap-4" : "gap-4 h-full")}>
            {!isMobile && (
              <Card className="nova-subcategoria-desktop shrink-0 rounded-[20px] p-5 bg-white border border-[#E5EAF1] shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
                <div className="flex items-center gap-2 mb-3.5 px-0.5">
                  <Search className="h-[18px] w-[18px] text-[#1e3a8a] shrink-0" strokeWidth={2.5} />
                  <h2 className="text-[19px] font-extrabold text-[#1e3a8a] tracking-[-0.015em] leading-tight">
                    Buscar Categoria
                  </h2>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#94A3B8] pointer-events-none" strokeWidth={2.2} />
                  <Input
                    type="text"
                    placeholder="Buscar categoria..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full h-[44px] pl-9 pr-8 rounded-xl text-[13.5px] font-medium text-[#1e293b] placeholder:text-[#94A3B8] placeholder:font-normal input-3d-premium"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm("")}
                      aria-label="Limpar busca"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={2.4} />
                    </button>
                  )}
                </div>
              </Card>
            )}

            <Card
              className={cn(
                "relative overflow-hidden transition-all duration-300",
                isMobile 
                  ? "rounded-[24px] p-[24px_20px]" 
                  : "nova-subcategoria-desktop flex-1 flex flex-col rounded-[20px] p-5 bg-white border border-[#E5EAF1] shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
              )}
              style={
                isMobile
                  ? {
                      background: "radial-gradient(circle at top right, rgba(255,255,255,.85), transparent 60%), linear-gradient(135deg, rgba(124,58,237,.20) 0%, rgba(124,58,237,.12) 35%, rgba(124,58,237,.06) 70%, transparent 100%), #F7F2FF",
                      border: "1px solid rgba(255,255,255,0.85)",
                      backgroundClip: "padding-box",
                      outline: "none",
                      boxShadow: "0 4px 12px rgba(124,58,237,0.06), 0 1px 3px rgba(124,58,237,0.03), inset 0 1px 0 rgba(255,255,255,.95)"
                    }
                  : undefined
              }
            >
              {isMobile && (
                <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden rounded-[24px]" style={{ zIndex: 0 }}>
                    <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 400 180">
                        <defs>
                            <linearGradient id="wave-grad-cat-mob" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.75" />
                                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.15" />
                            </linearGradient>
                        </defs>
                        <path d="M 60,0 C 150,55 240,65 380,15 L 400,0 Z" fill="rgba(255,255,255,0.5)" />
                        <path d="M 0,180 Q 120,115 220,135 T 400,85 L 400,180 Z" fill="url(#wave-grad-cat-mob)" />
                    </svg>
                </div>
              )}
              <div className="relative z-10 w-full h-full flex flex-col">
                <div className={cn("flex items-center", isMobile ? "mb-6 gap-1.5" : "gap-2.5 pb-3 mb-5 border-b border-[#F1F5F9]")}>
                  {!isMobile ? (
                    <div className="w-8 h-8 rounded-[10px] bg-[#FEF3C7]/70 flex items-center justify-center shrink-0">
                      <span className="text-[16px] leading-none">🗂️</span>
                    </div>
                  ) : (
                    <span className="text-xl">🗂️</span>
                  )}
                  <div className="flex flex-col min-w-0">
                    <h2
                      className={cn(
                        isMobile ? "font-extrabold text-[#1e3a8a] text-xl" : "text-[19px] font-extrabold text-[#1e3a8a] tracking-[-0.015em] leading-tight"
                      )}
                      style={isMobile ? { color: '#1e3a8a' } : undefined}
                    >
                      Nova Subcategoria
                    </h2>
                    {!isMobile && (
                      <span className="text-[11.5px] font-normal text-[#94A3B8] leading-tight mt-0.5">
                        Adicione uma nova subcategoria
                      </span>
                    )}
                  </div>
                </div>
                <CategoryForm
                  key={formKey}
                  onAddCategory={handleAddCategory}
                  onUpdateCategory={handleUpdateCategory}
                  editingCategory={null}
                  onCancelEdit={handleCancelEdit}
                  allCategories={allCategories}
                  hideCardWrapper={true}
                  compactDesktop={!isMobile}
                />
              </div>
            </Card>
          </div>

          <div className={cn(isMobile ? "w-full" : "h-full min-w-0")}>
            {isMobile ? (
              <div className="w-full flex flex-col pt-4 pb-2">
                <div className="flex items-center px-1 mb-3 gap-2">
                  <span className="text-xl leading-none">🗃️</span>
                  <h2 className="text-[19px] font-extrabold text-[#263B63] tracking-[-0.015em] leading-tight">
                    Categorias Cadastradas
                  </h2>
                </div>
                <React.Suspense fallback={
                  <div className="p-12 text-center text-muted-foreground animate-pulse font-medium">
                    Carregando lista de categorias...
                  </div>
                }>
                  <CategoriesList
                    categories={hierarchicalCategories}
                    onDeleteCategory={handleDeleteCategory}
                    onEditCategory={handleEditCategory}
                    onToggleCategoryActive={handleToggleCategoryActive}
                    isMobile={isMobile}
                    allFlatCategories={allCategories}
                    hideCardWrapper={true}
                    hideTitle={isMobile}
                    searchTerm={searchTerm}
                    onSearchChange={setSearchTerm}
                    selectedCategoryId={selectedCategoryId}
                    onSelectCategory={setSelectedCategoryId}
                  />
                </React.Suspense>
              </div>
            ) : (
              <React.Suspense fallback={
                <div className="p-12 text-center text-muted-foreground animate-pulse font-medium bg-white rounded-[20px] border border-[#E5EAF1]">
                  Carregando lista de categorias...
                </div>
              }>
                <CategoriesList
                  categories={hierarchicalCategories}
                  onDeleteCategory={handleDeleteCategory}
                  onEditCategory={handleEditCategory}
                  onToggleCategoryActive={handleToggleCategoryActive}
                  isMobile={false}
                  allFlatCategories={allCategories}
                  hideCardWrapper={true}
                  hideTitle={true}
                  searchTerm={searchTerm}
                  onSearchChange={setSearchTerm}
                  selectedCategoryId={selectedCategoryId}
                  onSelectCategory={setSelectedCategoryId}
                />
              </React.Suspense>
            )}
          </div>
        </div>
      </main>

      <Footer
        isMobile={isMobile}
        user={user}
        className={cn(isMobile ? "relative w-full mt-2 mb-[env(safe-area-inset-bottom,16px)] pt-2 pb-2 z-20 !bg-transparent" : "mt-8")}
      />

      {/* Novo Modal de Edição */}
      <EditCategoryModal
        isOpen={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
        editingCategory={editingCategory}
        onUpdateCategory={handleUpdateCategory}
        onDeleteCategory={handleDeleteCategory}
        onToggleCategoryActive={handleToggleCategoryActive}
        onCancelEdit={handleCancelEdit}
        allCategories={allCategories}
      />

      {/* Aviso de integridade referencial ao tentar excluir subcategoria com histórico */}
      <AlertDialog open={!!deleteBlockInfo} onOpenChange={(open) => !open && setDeleteBlockInfo(null)}>
        <AlertDialogContent
          className={cn(
            "antialiased",
            isMobile
              ? "dialog-mobile w-[94%] max-w-[94%] !px-5 p-5 !pb-5 !rounded-[22px]"
              : "sm:max-w-[430px] p-6 !pb-5 !rounded-[22px]"
          )}
          style={{
            background: "linear-gradient(180deg, #FFFFFF 0%, #FAFCFF 100%)",
            border: "1px solid rgba(203, 219, 238, 0.78)",
            boxShadow:
              "0 18px 42px -10px rgba(15, 23, 42, 0.14), 0 4px 12px rgba(30, 58, 138, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
          }}
        >
          <AlertDialogHeader className="space-y-0">
            <AlertDialogTitle className="flex items-center justify-center gap-2.5 text-[19px] font-bold text-[#2447A5] tracking-[-0.02em] leading-tight whitespace-nowrap">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  background: "linear-gradient(180deg, #FFFBEB 0%, #FEF3C7 100%)",
                  border: "1px solid rgba(245, 158, 11, 0.24)",
                  boxShadow:
                    "0 2px 6px -2px rgba(217, 119, 6, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.92)",
                }}
              >
                <ShieldAlert className="h-[19px] w-[19px] text-[#D97706]" strokeWidth={2.2} />
              </span>
              <span>Exclusão não permitida</span>
            </AlertDialogTitle>

            <AlertDialogDescription asChild>
              <div className="flex flex-col items-center text-center pt-2.5 space-y-3">
                <p className="text-[13.5px] font-medium text-[#64748B] leading-relaxed">
                  Esta subcategoria possui registros financeiros vinculados e não pode ser excluída.
                </p>

                <div className="w-full space-y-2">
                  <p className="text-[13.5px] font-bold text-[#1E293B] leading-tight">
                    "{deleteBlockInfo?.category.nome}"
                  </p>

                  {deleteBlockInfo && deleteBlockInfo.items.length > 0 ? (
                    <div className="flex flex-wrap items-stretch justify-center gap-2 w-full">
                      {deleteBlockInfo.items.map((item) => (
                        <div
                          key={item.label}
                          className="flex-1 min-w-[96px] rounded-[12px] px-3 py-2 flex flex-col items-center justify-center"
                          style={{
                            background: "linear-gradient(180deg, #F6FAFF 0%, #EEF5FE 100%)",
                            border: "1px solid #DCE7F6",
                            boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.90)",
                          }}
                        >
                          <span className="text-[17px] font-bold text-[#1E3A8A] tabular-nums leading-tight">
                            {item.count}
                          </span>
                          <span className="text-[11.5px] font-medium text-[#64748B] leading-tight mt-0.5">
                            {item.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className="rounded-[12px] px-3 py-2 text-[12.5px] font-semibold text-[#1E3A8A]"
                      style={{
                        background: "linear-gradient(180deg, #F6FAFF 0%, #EEF5FE 100%)",
                        border: "1px solid #DCE7F6",
                      }}
                    >
                      {deleteBlockInfo?.summary}
                    </div>
                  )}
                </div>

                {deleteBlockInfo?.category.ativo !== false && (
                  <p className="text-[12.5px] font-medium text-[#64748B] leading-relaxed pt-0.5">
                    Você pode desativar esta subcategoria para ocultá-la de novos lançamentos, preservando todo o histórico financeiro.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter className="flex flex-row items-center justify-center gap-2.5 mt-4">
            <AlertDialogCancel
              className="flex-1 rounded-[14px] h-11 mt-0 font-semibold text-[15px] tracking-[-0.01em] text-[#334155] hover:text-[#1E293B] hover:!bg-[#F1F6FD] transition-all active:translate-y-[0.5px] active:scale-[0.99]"
              style={{
                background: "linear-gradient(180deg, #FFFFFF 0%, #F7F9FC 100%)",
                border: "1px solid #DCE5F0",
                boxShadow:
                  "0 2px 6px -1px rgba(15, 23, 42, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.95), inset 0 -1px 0 rgba(15, 23, 42, 0.04)",
              }}
            >
              Fechar
            </AlertDialogCancel>
            {deleteBlockInfo?.category.ativo !== false && (
              <AlertDialogAction
                onClick={() => {
                  if (deleteBlockInfo) {
                    toggleCategoryActiveMutation.mutate({
                      id: deleteBlockInfo.category.id,
                      ativo: false,
                    });
                    setDeleteBlockInfo(null);
                  }
                }}
                className="flex-1 rounded-[14px] h-11 font-semibold text-[15px] tracking-[-0.01em] text-white border-none transition-all hover:brightness-[1.04] active:translate-y-[0.5px] active:scale-[0.99] flex items-center justify-center gap-1.5"
                style={{
                  background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 55%, #1D58C8 100%)",
                  boxShadow:
                    "0 4px 12px -2px rgba(37, 99, 235, 0.28), 0 1px 2px rgba(29, 88, 200, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.30), inset 0 -1px 0 rgba(15, 23, 42, 0.12)",
                }}
              >
                <EyeOff className="h-4 w-4 text-white shrink-0" strokeWidth={2.2} />
                Desativar
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div >
  );
};

export default Categories;

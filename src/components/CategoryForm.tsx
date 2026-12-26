import { useState, useRef, useEffect, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppCategory } from "@/types/finance";
import { toast } from "sonner";
import { X, PlusCircle, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn, getBorderClass } from "@/lib/utils";
import DynamicIcon from "./DynamicIcon";
import { getCategoryColor } from "@/lib/categoryColors";
import { IconPickerModal } from "./IconPickerModal";

interface CategoryFormProps {
  onAddCategory: (
    category: Omit<AppCategory, "id" | "user_id" | "created_at">
  ) => void;
  onUpdateCategory?: (
    id: string,
    category: Omit<AppCategory, "id" | "user_id" | "created_at">
  ) => void;
  editingCategory?: AppCategory | null;
  onCancelEdit?: () => void;
  onDeleteCategory?: (id: string) => void;
  onToggleCategoryActive?: (category: AppCategory) => void;
  allCategories: AppCategory[];
  hideCardWrapper?: boolean;
  excludeCategoryIds?: string[];
  defaultParentId?: string;
  compactDesktop?: boolean;
}

const UNSELECTED_VALUE = "unselected";
const toastDuration = 1000;
const toastSuccessStyle = { backgroundColor: "#FFFFFF", color: "#006000", border: "1px solid #E5FFE5" };
const toastErrorStyle = { backgroundColor: "#FFFFFF", color: "#FF2929", border: "1px solid #FFE5E5" };

export const CategoryForm = ({
  onAddCategory,
  onUpdateCategory,
  editingCategory,
  onCancelEdit,
  onDeleteCategory,
  onToggleCategoryActive,
  allCategories,
  hideCardWrapper = false,
  excludeCategoryIds = [],
  defaultParentId,
  compactDesktop = false,
}: CategoryFormProps) => {
  const [nome, setNome] = useState("");
  const [icone, setIcone] = useState("😀");
  const [cor, setCor] = useState("hsl(210, 70%, 50%)");
  const [selectedParentId, setSelectedParentId] = useState<string | null>(defaultParentId || null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const isMobile = useIsMobile();
  const isCompact = compactDesktop && !isMobile;

  useEffect(() => {
    if (editingCategory) {
      setNome(editingCategory.nome);
      setIcone(editingCategory.icone);
      setCor(editingCategory.cor);
      setSelectedParentId(editingCategory.parent_id);
    } else {
      setNome("");
      setIcone("😀");

      if (defaultParentId) {
        const parent = allCategories.find(c => c.id === defaultParentId);
        if (parent) {
          setCor(getCategoryColor(parent, allCategories));
        } else {
          setCor("hsl(210, 70%, 50%)");
        }
        setSelectedParentId(defaultParentId);
      } else {
        setCor("hsl(210, 70%, 50%)");
        setSelectedParentId(null);
      }
    }
  }, [editingCategory?.id, defaultParentId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!selectedParentId || selectedParentId === UNSELECTED_VALUE) {
      toast.error("Selecione uma Categoria Principal para a subcategoria.", {
        duration: toastDuration,
        style: toastErrorStyle,
      });
      return;
    }

    if (!nome.trim()) {
      toast.error("Preencha o nome da subcategoria", {
        duration: toastDuration,
        style: toastErrorStyle,
      });
      return;
    }

    const categoryData: Omit<AppCategory, "id" | "user_id" | "created_at"> = {
      nome: nome.trim(),
      icone,
      cor,
      forma_pagamento: null,
      parent_id: selectedParentId,
    };

    if (editingCategory && onUpdateCategory) {
      onUpdateCategory(editingCategory.id, categoryData);
    } else {
      onAddCategory(categoryData);
    }

    if (!editingCategory && onCancelEdit) {
      onCancelEdit();
    }
  };

  const handleCancel = () => {
    if (onCancelEdit) {
      onCancelEdit();
    }
  };

  const possibleParentCategories = useMemo(() => {
    return allCategories.filter((cat) =>
      cat.parent_id === null && !excludeCategoryIds.includes(cat.id)
    );
  }, [allCategories, excludeCategoryIds]);

  const formContent = (
    <>
      {!hideCardWrapper && (
        <div className="flex items-center justify-between mb-6">
          <h2 className={cn("text-2xl font-bold", isMobile && "text-xl")}>
            🗂️ {editingCategory ? "Editar Subcategoria" : "Nova Subcategoria"}
          </h2>
          {editingCategory && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleCancel}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      )}

      <form
        id="category-form"
        onSubmit={handleSubmit}
        className={cn(
          isMobile ? "space-y-2" : isCompact ? "flex flex-col flex-1 gap-[17px]" : "space-y-[20px]"
        )}
      >
        <div className={cn(isCompact ? "space-y-1.5" : "space-y-1")}>
          <Label className={cn("font-medium mb-0.5 inline-block", isMobile ? "text-xs text-gray-800" : isCompact ? "text-[13px] text-[#334155]" : "text-gray-800")}>
            Categoria Principal {isCompact && <span className="text-red-500 font-bold">*</span>}
          </Label>
          <Select
            value={selectedParentId || UNSELECTED_VALUE}
            onValueChange={(value) => {
              const newParentId = value === UNSELECTED_VALUE ? null : value;
              setSelectedParentId(newParentId);

              if (newParentId) {
                const parent = allCategories.find(c => c.id === newParentId);
                if (parent) {
                  setCor(getCategoryColor(parent, allCategories));
                }
              }
            }}
            disabled={editingCategory?.user_id === null || !!defaultParentId}
          >
            <SelectTrigger
              id="parent_id"
              className={cn(
                "transition-all duration-200 input-3d-premium",
                isCompact
                  ? "h-[46px] rounded-xl text-[14px] font-medium text-[#1e293b]"
                  : cn(
                      "rounded-xl text-gray-800 font-bold input-white",
                      isMobile ? "h-9 text-sm" : "h-[46px] text-[15px]",
                      getBorderClass({ variant: "yellow" })
                    )
              )}
              style={!isMobile && !isCompact ? { height: '46px', minHeight: '46px', maxHeight: '46px' } : undefined}
            >
              <SelectValue placeholder="Selecione a Categoria Principal" />
            </SelectTrigger>
            <SelectContent className="max-h-[280px] w-[--radix-select-trigger-width] rounded-2xl border-none shadow-xl">
              {possibleParentCategories
                .filter(
                  (cat) => cat.id !== editingCategory?.id && cat.id !== ""
                )
                .map((cat) => (
                  <SelectItem
                    key={cat.id}
                    value={cat.id}
                    className={cn(isMobile && "text-sm")}
                  >
                    <span className="flex items-center gap-2">
                      <DynamicIcon
                        name={cat.icone}
                        className="h-4 w-4"
                        color={getCategoryColor(cat, allCategories)}
                      />
                      {cat.nome}
                    </span>
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        <div className={cn(isCompact ? "space-y-1.5" : "space-y-1")}>
          <Label htmlFor="nome" className={cn("font-medium mb-0.5 inline-block", isMobile ? "text-xs text-gray-800" : isCompact ? "text-[13px] text-[#334155]" : "text-gray-800")}>
            Nome da Subcategoria {isCompact && <span className="text-red-500 font-bold">*</span>}
          </Label>
          <Input
            id="nome"
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex: Academia, Pet, etc."
            required
            className={cn(
              "transition-all duration-200 input-3d-premium",
              isCompact
                ? "h-[46px] rounded-xl text-[14px] font-medium text-[#1e293b] placeholder:text-[#94A3B8] placeholder:font-normal"
                : cn(
                    "rounded-xl text-gray-800 font-bold input-white",
                    isMobile ? "h-9 text-sm" : "h-[46px] text-[15px]",
                    getBorderClass({ variant: "yellow" })
                  )
            )}
            style={!isMobile && !isCompact ? { height: '46px', minHeight: '46px', maxHeight: '46px' } : undefined}
            disabled={editingCategory?.user_id === null}
          />
        </div>

        {editingCategory && onToggleCategoryActive ? (
          <div className={cn("grid grid-cols-2 gap-x-4 gap-y-1.5 items-center", !isCompact && "!mb-4")}>
            {/* Linha 1, Coluna 1: Rótulo Ícone / Emoji */}
            <Label className={cn("font-medium inline-block self-start", isMobile ? "text-xs text-gray-800" : isCompact ? "text-[13px] text-[#334155]" : "text-gray-800")}>
              Ícone / Emoji
            </Label>

            {/* Linha 1, Coluna 2: Rótulo de status alinhado na mesma linha superior */}
            <Label
              className={cn(
                "font-semibold inline-block text-center justify-self-center self-start select-none",
                isMobile ? "text-xs" : isCompact ? "text-[13px]" : "text-sm",
                editingCategory.ativo !== false ? "text-emerald-700" : "text-red-600"
              )}
            >
              {editingCategory.ativo !== false ? "Ativa" : "Desativada"}
            </Label>

            {/* Linha 2, Coluna 1: Campo Ícone / Emoji com exatamente 50% da largura */}
            <div className="relative w-full">
              <button
                type="button"
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className={cn(
                  "w-full flex items-center justify-center transition-all duration-200 input-3d-premium",
                  isCompact
                    ? "h-[58px] rounded-[14px] text-2xl"
                    : cn(
                        "rounded-[14px] text-4xl input-white",
                        isMobile ? "p-2 text-3xl h-16" : "p-4 h-20",
                        getBorderClass({ variant: "yellow" })
                      )
                )}
                disabled={editingCategory?.user_id === null}
              >
                <DynamicIcon name={icone} className={cn(isMobile ? "w-10 h-10" : isCompact ? "w-7 h-7" : "w-12 h-12")} />
              </button>

              <IconPickerModal
                open={showEmojiPicker}
                onOpenChange={setShowEmojiPicker}
                onSelectIcon={setIcone}
                showBrands={true}
              />
            </div>

            {/* Linha 2, Coluna 2: Switch centralizado verticalmente exatamente no meio do campo de emoji */}
            <div className="flex items-center justify-center w-full">
              <button
                type="button"
                role="switch"
                aria-checked={editingCategory.ativo !== false}
                aria-label={editingCategory.ativo === false ? "Reativar subcategoria" : "Desativar subcategoria"}
                title={editingCategory.ativo === false ? "Subcategoria desativada — clique para reativar" : "Subcategoria ativa — clique para desativar"}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleCategoryActive(editingCategory);
                }}
                className="relative inline-flex items-center w-[56px] h-[28px] p-[3px] rounded-full transition-all duration-200 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-blue-400 active:scale-[0.97]"
                style={
                  editingCategory.ativo !== false
                    ? {
                        background: "linear-gradient(180deg, #22C55E 0%, #16A34A 100%)",
                        boxShadow:
                          "inset 0 1px 2px rgba(0, 0, 0, 0.14), 0 2px 6px rgba(22, 163, 74, 0.25)",
                      }
                    : {
                        background: "linear-gradient(180deg, #F87171 0%, #DC2626 100%)",
                        boxShadow:
                          "inset 0 1px 2px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(220, 38, 38, 0.25)",
                      }
                }
              >
                <span
                  className={cn(
                    "block w-[22px] h-[22px] rounded-full bg-white transition-transform duration-200 ease-out",
                    editingCategory.ativo !== false ? "translate-x-[28px]" : "translate-x-0"
                  )}
                  style={{
                    boxShadow: "0 2px 5px rgba(15, 23, 42, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
                  }}
                />
              </button>
            </div>
          </div>
        ) : (
          <div className={cn(isCompact ? "space-y-1.5" : "space-y-1 !mb-4")}>
            <Label className={cn("font-medium mb-0.5 inline-block", isMobile ? "text-xs text-gray-800" : isCompact ? "text-[13px] text-[#334155]" : "text-gray-800")}>
              Ícone / Emoji
            </Label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className={cn(
                  "w-full flex items-center justify-center transition-all duration-200 input-3d-premium",
                  isCompact
                    ? "h-[58px] rounded-xl text-2xl"
                    : cn(
                        "rounded-xl text-4xl input-white",
                        isMobile ? "p-2 text-3xl h-16" : "p-4 h-20",
                        getBorderClass({ variant: "yellow" })
                      )
                )}
                disabled={editingCategory?.user_id === null}
              >
                <DynamicIcon name={icone} className={cn(isMobile ? "w-10 h-10" : isCompact ? "w-7 h-7" : "w-12 h-12")} />
              </button>

              <IconPickerModal
                open={showEmojiPicker}
                onOpenChange={setShowEmojiPicker}
                onSelectIcon={setIcone}
                showBrands={true}
              />
            </div>
          </div>
        )}

        {isMobile && <div className="h-4" />}
        <div className={cn("flex gap-4 w-full", isMobile ? "mt-0" : isCompact ? "mt-auto pt-3" : "!mt-[38px]")}>
          {editingCategory && (
            onDeleteCategory && editingCategory.user_id !== null ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    className={cn(
                      "flex-1 rounded-[15px] font-bold text-white border-none transition-all hover:-translate-y-[0.5px] active:translate-y-[0.5px] active:scale-[0.99] antialiased flex items-center justify-center gap-1.5 text-[16px] tracking-[-0.01em]",
                      isMobile ? "h-11" : "h-11"
                    )}
                    style={{
                      background: "linear-gradient(180deg, #F87171 0%, #EF4444 52%, #DC2626 100%)",
                      boxShadow:
                        "0 4px 12px -2px rgba(220, 38, 38, 0.28), 0 1px 2px rgba(185, 28, 28, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.30), inset 0 -1px 0 rgba(127, 29, 29, 0.16)",
                      fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                    }}
                    size="lg"
                  >
                    <Trash2 className="h-4 w-4 shrink-0 text-white" strokeWidth={2.3} />
                    Excluir
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent
                  className={cn(
                    "antialiased",
                    isMobile
                      ? "dialog-mobile w-[95%] max-w-[95%] !px-5 p-5 !pb-5 min-h-[180px] !rounded-[22px]"
                      : "sm:max-w-[400px] p-6 !pb-5 !rounded-[22px]"
                  )}
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid rgba(203, 219, 238, 0.72)",
                    boxShadow:
                      "0 18px 40px -10px rgba(15, 23, 42, 0.14), 0 4px 12px rgba(30, 58, 138, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                  }}
                >
                  <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center justify-center gap-2.5 text-[19px] font-bold text-[#1E3A8A] tracking-[-0.02em]">
                      <Trash2 className="h-[21px] w-[21px] text-[#DC2626] shrink-0" strokeWidth={2.2} />
                      Confirmar Exclusão
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-center text-[13.5px] font-medium text-[#64748B] leading-relaxed pt-1">
                      Tem certeza que deseja excluir a subcategoria{" "}
                      <span className="font-bold text-[#1E293B]">"{editingCategory.nome}"</span>?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter
                    className={cn(
                      "flex flex-col sm:flex-row justify-center gap-2.5 mt-3",
                      isMobile && "flex-row items-center justify-between"
                    )}
                  >
                    <AlertDialogCancel
                      className="flex-1 rounded-[14px] font-semibold text-[#334155] hover:text-[#1E293B] transition-all active:translate-y-[0.5px] active:scale-[0.99] text-[15px] tracking-[-0.01em] mt-0 h-11"
                      style={{
                        background: "linear-gradient(180deg, #FFFFFF 0%, #F6F8FB 100%)",
                        border: "1px solid #DCE5F0",
                        boxShadow:
                          "0 2px 6px -1px rgba(15, 23, 42, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.95), inset 0 -1px 0 rgba(15, 23, 42, 0.04)",
                      }}
                    >
                      Cancelar
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => onDeleteCategory(editingCategory.id)}
                      className="flex-1 rounded-[14px] font-bold text-white border-none transition-all hover:-translate-y-[0.5px] active:translate-y-[0.5px] active:scale-[0.99] text-[15px] tracking-[-0.01em] h-11 flex items-center justify-center gap-1.5"
                      style={{
                        background: "linear-gradient(180deg, #F87171 0%, #EF4444 52%, #DC2626 100%)",
                        boxShadow:
                          "0 4px 12px -2px rgba(220, 38, 38, 0.28), 0 1px 2px rgba(185, 28, 28, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.30), inset 0 -1px 0 rgba(127, 29, 29, 0.16)",
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-white shrink-0" strokeWidth={2.3} />
                      Excluir
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : (
              <Button
                type="button"
                onClick={handleCancel}
                className={cn(
                  "flex-1 rounded-xl btn-3d font-black !text-[#1E40AF] border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] text-lg",
                  isMobile && "h-11 text-lg"
                )}
                style={{ "--cor-topo": "#E0E7FF", "--cor-base": "#C7D2FE" } as any}
                size="lg"
              >
                Cancelar
              </Button>
            )
          )}
          <Button
            type="submit"
            className={cn(
              editingCategory
                ? "flex-1 rounded-[15px] font-bold text-[#1E3A8A] border-none transition-all hover:-translate-y-[0.5px] active:translate-y-[0.5px] active:scale-[0.99] antialiased flex items-center justify-center gap-1.5 text-[16px] tracking-[-0.01em] h-11"
                : cn(
                    "flex-1 rounded-xl btn-3d border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] flex items-center justify-center gap-1.5",
                    isCompact
                      ? "h-[46px] font-extrabold tracking-[0.3px] !text-[#263B63] text-[15.5px]"
                      : cn(
                          "font-black !text-[#374151] text-lg",
                          isMobile && "h-11 text-lg"
                        )
                  )
            )}
            style={
              editingCategory
                ? {
                    background: "linear-gradient(180deg, #FFE066 0%, #FACC15 54%, #EAB308 100%)",
                    boxShadow:
                      "0 4px 12px -2px rgba(202, 138, 4, 0.28), 0 1px 2px rgba(161, 98, 7, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.55), inset 0 -1px 0 rgba(133, 77, 14, 0.16)",
                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                  }
                : isCompact
                  ? ({ "--cor-topo": "#FFD54F", "--cor-base": "#FFC107", fontFamily: "'Inter', sans-serif" } as any)
                  : ({ "--cor-topo": "#FFD54F", "--cor-base": "#FFC107" } as any)
            }
            size="lg"
            disabled={editingCategory?.user_id === null}
          >
            {isCompact && !editingCategory && <PlusCircle className="h-[18px] w-[18px] text-[#263B63] shrink-0" strokeWidth={2.5} />}
            {editingCategory ? "Atualizar" : "Adicionar Subcategoria"}
          </Button>
        </div>
      </form>
    </>
  );

  return hideCardWrapper ? (
    formContent
  ) : (
    <Card
      className={cn(
        "p-6 animate-fade-in rounded-xl shadow-sm",
        isMobile && "p-4",
        !isMobile && "max-w-[700px] mx-auto"
      )}
    >
      {formContent}
    </Card>
  );
};

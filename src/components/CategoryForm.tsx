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
import { X, PlusCircle } from "lucide-react";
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
  }, [editingCategory, defaultParentId, allCategories]);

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

        <div className={cn(isCompact ? "space-y-1.5" : "space-y-1 !mb-4")}>
          <Label className={cn("font-medium mb-0.5 inline-block", isMobile ? "text-xs text-gray-800" : isCompact ? "text-[13px] text-[#334155]" : "text-gray-800")}>Ícone / Emoji</Label>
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

        {isMobile && <div className="h-4" />}
        <div className={cn("flex gap-4 w-full", isMobile ? "mt-0" : isCompact ? "mt-auto pt-3" : "!mt-[38px]")}>
          {editingCategory && (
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
          )}
          <Button
            type="submit"
            className={cn(
              "flex-1 rounded-xl btn-3d border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] flex items-center justify-center gap-1.5",
              isCompact
                ? "h-[46px] font-extrabold tracking-[0.3px] !text-[#263B63] text-[15.5px]"
                : cn(
                    "font-black !text-[#374151] text-lg",
                    isMobile && "h-11 text-lg"
                  )
            )}
            style={
              isCompact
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

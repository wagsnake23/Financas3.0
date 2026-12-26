import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CategoryForm } from "@/components/CategoryForm";
import { AppCategory } from "@/types/finance";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";

interface EditCategoryModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  editingCategory: AppCategory | null;
  onUpdateCategory: (id: string, category: Omit<AppCategory, "id" | "user_id" | "created_at">) => void;
  onDeleteCategory?: (id: string) => void;
  onToggleCategoryActive?: (category: AppCategory) => void;
  onCancelEdit: () => void;
  allCategories: AppCategory[];
}

export const EditCategoryModal: React.FC<EditCategoryModalProps> = ({
  isOpen,
  onOpenChange,
  editingCategory,
  onUpdateCategory,
  onDeleteCategory,
  onToggleCategoryActive,
  onCancelEdit,
  allCategories,
}) => {
  const isMobile = useIsMobile();

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className={cn(
        "card-yellow no-rim !border-2 !border-white shadow-2xl",
        isMobile ? "dialog-mobile pb-2 w-[99%] max-w-[99%] !px-4 !rounded-[22px]" : "sm:max-w-[425px] sm:max-h-[90vh] overflow-y-auto !rounded-[22px]"
      )} style={{ backgroundColor: "rgba(254, 249, 195, 0.5)", backdropFilter: "blur(15px)" }}>
        <DialogHeader
          className={cn(
            "flex flex-row items-center justify-center gap-2",
            isMobile && "absolute top-3.5 left-4 right-12 text-left"
          )}
        >
          <span className="text-2xl select-none mr-2">🗂️</span>
          <DialogTitle
            className={cn("font-bold pb-[1px] text-[#374151] text-lg tracking-[-0.02em] antialiased")}
            style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
          >
            Editar Subcategoria
          </DialogTitle>
        </DialogHeader>
        <div className={cn(isMobile && "form-body pb-2")}>
          {editingCategory && (
            <CategoryForm
              onAddCategory={() => { }} // Não usado no modo de edição
              onUpdateCategory={onUpdateCategory}
              onDeleteCategory={onDeleteCategory}
              onToggleCategoryActive={onToggleCategoryActive}
              editingCategory={editingCategory}
              onCancelEdit={onCancelEdit}
              allCategories={allCategories}
              hideCardWrapper={true} // Passando a nova prop aqui
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

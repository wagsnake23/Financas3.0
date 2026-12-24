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

interface AddSubcategoryModalProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onAddCategory: (category: Omit<AppCategory, "id" | "user_id" | "created_at">) => void;
    allCategories: AppCategory[];
    onSuccess?: () => void;
    excludeCategoryIds?: string[];
    defaultParentId?: string;
}

export const AddSubcategoryModal: React.FC<AddSubcategoryModalProps> = ({
    isOpen,
    onOpenChange,
    onAddCategory,
    allCategories,
    onSuccess,
    excludeCategoryIds,
    defaultParentId,
}) => {
    const isMobile = useIsMobile();

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent aria-describedby={undefined} className={cn(
                "card-yellow no-rim !border-2 !border-white shadow-2xl",
                isMobile ? "dialog-mobile pb-2 w-[99vw] max-w-[99vw] !rounded-[22px]" : "sm:max-w-[425px] sm:max-h-[90vh] overflow-y-auto !rounded-[22px]"
            )} style={{ backgroundColor: "rgba(254, 249, 195, 0.5)", backdropFilter: "blur(15px)" }}>
                <DialogHeader
                    className={cn(
                        "flex flex-row items-center justify-center gap-2",
                        isMobile && "absolute top-3.5 left-4 right-12 text-left"
                    )}
                >
                    <span className="text-2xl select-none mr-2">🗂️</span>
                    <DialogTitle className={cn("font-black pb-[1px] text-[#374151] text-lg")}>
                        Nova Subcategoria
                    </DialogTitle>
                </DialogHeader>
                <div className={cn(isMobile && "form-body pb-2")}>
                    <CategoryForm
                        onAddCategory={(cat) => {
                            onAddCategory(cat);
                            if (onSuccess) onSuccess();
                        }}
                        onUpdateCategory={() => { }}
                        editingCategory={null}
                        onCancelEdit={() => onOpenChange(false)}
                        allCategories={allCategories}
                        hideCardWrapper={true}
                        excludeCategoryIds={excludeCategoryIds}
                        defaultParentId={defaultParentId}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
};

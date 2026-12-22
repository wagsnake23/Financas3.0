import { useState, useMemo, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { AppCategory } from "@/types/finance";
import DynamicIcon from "./DynamicIcon";
import {
  Search,
  SquarePen,
  Trash2,
  ChevronRight,
  ChevronDown,
  Layers,
} from "lucide-react";
import { PAYMENT_METHODS } from "@/data/colorPalette";
import { cn } from "@/lib/utils";
import { getCategoryColor } from "@/lib/categoryColors";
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

// Helper interface for hierarchical categories
interface HierarchicalCategory extends AppCategory {
  subCategories?: HierarchicalCategory[];
}

interface CategoryItemProps {
  category: HierarchicalCategory;
  onDeleteCategory: (id: string) => void;
  onEditCategory: (category: AppCategory) => void;
  level?: number;
  initialExpanded?: boolean; // Control initial expansion state
  allFlatCategories: AppCategory[]; // NEW: Pass all flat categories to find parent color
  categoryNumber?: string; // NEW: Prop for category number
  isMobile: boolean; // Add isMobile prop
}

const getMobileCategoryPastelStart = (name: string, fallbackColor: string): string => {
  const normalized = (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (normalized.includes("alimentacao")) return "#FFF0E5";
  if (normalized.includes("educacao")) return "#EDF3FF";
  if (normalized.includes("familia")) return "#FFF0F7";
  if (normalized.includes("financeiro")) return "#FFF7E7";
  if (normalized.includes("lazer")) return "#F7EEFF";
  if (normalized.includes("moradia")) return "#EAF8FC";
  if (normalized.includes("pessoais")) return "#FFF0F5";
  if (normalized.includes("receita") || normalized.includes("investimento")) return "#EAF9F0";
  if (normalized.includes("saude")) return "#FFF0F0";
  return `${fallbackColor}14`;
};

const getMobileCategoryBodyTint = (name: string, fallbackColor: string): string => {
  const normalized = (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (normalized.includes("alimentacao")) return "#FFF8F3";
  if (normalized.includes("educacao")) return "#F6F9FF";
  if (normalized.includes("familia")) return "#FFF8FC";
  if (normalized.includes("financeiro")) return "#FFFBF2";
  if (normalized.includes("lazer")) return "#FAF6FF";
  if (normalized.includes("moradia")) return "#F4FBFD";
  if (normalized.includes("pessoais")) return "#FFF7FA";
  if (normalized.includes("receita") || normalized.includes("investimento")) return "#F4FCF7";
  if (normalized.includes("saude")) return "#FFF7F7";
  return `${fallbackColor}0A`;
};

const getPaymentMethodLabel = (value?: string | null) => {
  if (!value || value === "none") return null;
  const method = PAYMENT_METHODS.find((m) => m.value === value);
  return method?.label || value;
};

const CategoryItem = ({
  category,
  onDeleteCategory,
  onEditCategory,
  level = 0,
  initialExpanded = false,
  allFlatCategories,
  categoryNumber,
  isMobile,
  expandedId,
  onToggleExpand,
}: CategoryItemProps & { expandedId?: string | null; onToggleExpand?: (id: string) => void }) => {
  const paymentLabel = getPaymentMethodLabel(category.forma_pagamento);
  const hasSubcategories =
    category.subCategories && category.subCategories.length > 0;
  
  const [localExpanded, setLocalExpanded] = useState(initialExpanded);
  
  // Use expandedId from parent for root level (desktop master-detail), 
  // fallback to local state for mobile/nested accordions.
  const isExpanded = (level === 0 && expandedId !== undefined) 
    ? expandedId === category.id 
    : localExpanded;
  
  const isDefault = category.user_id === null;

  // Determine the effective color based on level and parent
  const effectiveColor = useMemo(() => {
    return getCategoryColor(category, allFlatCategories);
  }, [category, allFlatCategories]);

  // Mobile Soft 3D Premium Accordion Card (somente mobile, level === 0)
  if (isMobile && level === 0) {
    const subCount = category.subCategories?.length || 0;
    const pastelStart = getMobileCategoryPastelStart(category.nome, effectiveColor);
    const pastelBody = getMobileCategoryBodyTint(category.nome, effectiveColor);
    const handleToggle = () => {
      if (!hasSubcategories) return;
      if (onToggleExpand) {
        onToggleExpand(category.id);
      } else {
        setLocalExpanded((prev) => !prev);
      }
    };

    return (
      <div
        className="w-full rounded-[16px] overflow-hidden transition-all duration-200 motion-reduce:transition-none"
        style={{
          background: isExpanded
            ? `linear-gradient(180deg, ${pastelStart} 0%, ${pastelBody} 72px, ${pastelBody} 100%)`
            : `linear-gradient(135deg, ${pastelStart} 0%, #FFFFFF 100%)`,
          border: isExpanded
            ? `1px solid ${effectiveColor}45`
            : "1px solid #E3E8F0",
          boxShadow: isExpanded
            ? `0 6px 16px -4px ${effectiveColor}1F, 0 2px 5px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.98)`
            : "0 2px 6px rgba(15, 23, 42, 0.04), 0 1px 2px rgba(15, 23, 42, 0.03), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
        }}
      >
        {/* Cabeçalho da Categoria Principal */}
        <div
          role={hasSubcategories ? "button" : undefined}
          tabIndex={hasSubcategories ? 0 : undefined}
          aria-expanded={hasSubcategories ? isExpanded : undefined}
          onClick={handleToggle}
          onKeyDown={(e) => {
            if (hasSubcategories && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              handleToggle();
            }
          }}
          className={cn(
            "flex items-center justify-between gap-2.5 px-3.5 py-3 w-full select-none transition-colors duration-200",
            hasSubcategories && "cursor-pointer active:opacity-90"
          )}
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center relative transition-transform duration-200 flex-shrink-0"
              style={{
                background: `linear-gradient(135deg, ${effectiveColor} 0%, ${effectiveColor}dd 100%)`,
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.3), 0 3px 0 ${effectiveColor}aa, 0 4px 8px rgba(0,0,0,0.12)`,
                border: `1px solid ${effectiveColor}33`,
              }}
            >
              <DynamicIcon name={category.icone} className="text-white drop-shadow-sm h-5 w-5 text-2xl" />
            </div>
            <div className="flex flex-col flex-1 min-w-0 text-left">
              <p className="text-[15px] font-bold text-[#263B63] leading-tight truncate">
                {category.nome}
              </p>
              <span className="text-[12px] font-medium text-[#8995A5] leading-tight mt-0.5">
                {subCount} {subCount === 1 ? "subcategoria" : "subcategorias"}
              </span>
            </div>
          </div>

          {hasSubcategories && (
            <button
              type="button"
              aria-label={isExpanded ? `Recolher ${category.nome}` : `Expandir ${category.nome}`}
              onClick={(e) => {
                e.stopPropagation();
                handleToggle();
              }}
              className="h-8 w-8 rounded-full flex items-center justify-center shrink-0 transition-colors hover:bg-black/[0.04]"
            >
              <ChevronDown
                className={cn(
                  "h-5 w-5 transition-transform duration-200 motion-reduce:transition-none",
                  isExpanded ? "rotate-180" : "rotate-0 text-[#94A3B8]"
                )}
                style={isExpanded ? { color: effectiveColor } : undefined}
                strokeWidth={2.6}
              />
            </button>
          )}
        </div>

        {/* Subcategorias Expandidas (dentro do mesmo conjunto visual, com transição suave de 200ms) */}
        {hasSubcategories && (
          <div
            className={cn(
              "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
              isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
            )}
          >
            <div className="overflow-hidden">
              <div
                className="px-3 pb-3 pt-2.5 flex flex-col gap-2 bg-transparent"
                style={{ borderTop: `1px solid ${effectiveColor}20` }}
              >
                {category.subCategories?.map((subCat) => {
                  const subIsDefault = subCat.user_id === null;
                  const subPaymentLabel = getPaymentMethodLabel(subCat.forma_pagamento);

                  return (
                    <div
                      key={subCat.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-[12px] bg-white border border-[#E8EDF4] shadow-[0_1.5px_4px_rgba(15,23,42,0.04)] w-full min-w-0"
                    >
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <div className="w-8 h-8 rounded-[9px] bg-[#F4F7FB] border border-[#E8EDF4] flex items-center justify-center shrink-0">
                          <DynamicIcon name={subCat.icone} className="h-[19px] w-[19px] text-[18px] leading-none" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] font-semibold text-[#263B63] leading-tight line-clamp-2 break-words">
                            {subCat.nome}
                          </p>
                          {subPaymentLabel && (
                            <span className="text-[11px] text-[#8995A5] font-normal">
                              {subPaymentLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      {!subIsDefault && subCat.parent_id !== null && (
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => onEditCategory(subCat)}
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            aria-label={`Editar ${subCat.nome}`}
                          >
                            <SquarePen className="h-4 w-4" />
                          </Button>

                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                aria-label={`Excluir ${subCat.nome}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent
                              className="dialog-mobile w-[99%] max-w-[99%] !px-4 p-4 !pb-4 min-h-[180px] !rounded-[22px] shadow-none border-none"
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
                                  <Trash2 className="h-6 w-6 text-destructive" />
                                  Confirmar Exclusão
                                </AlertDialogTitle>
                                <AlertDialogDescription className="text-center">
                                  Tem certeza que deseja excluir a subcategoria{" "}
                                  <span className="font-bold text-foreground">"{subCat.nome}"</span>?
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter className="flex flex-row items-center justify-between gap-2 mt-2">
                                <AlertDialogCancel
                                  className="flex-1 rounded-xl btn-3d font-black !text-[#1E40AF] border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] mt-0 h-11 text-lg"
                                  style={{ "--cor-topo": "#E0E7FF", "--cor-base": "#C7D2FE" } as any}
                                >
                                  Cancelar
                                </AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => onDeleteCategory(subCat.id)}
                                  className="flex-1 rounded-2xl btn-3d font-black text-white border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] h-12 text-lg"
                                  style={{ "--cor-topo": "#FF6B6B", "--cor-base": "#E54D4D" } as any}
                                >
                                  Excluir
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div
        className={cn(
          "flex items-center justify-between p-3 border rounded-xl hover:border-primary/50 transition-all !bg-white w-full",
          (!isMobile && level > 0) ? "h-[59px]" : "min-h-[64px]"
        )}
        style={{
          borderColor: effectiveColor,
          borderWidth: level === 0 ? "1px" : "0.5px",
        }} // Apply effectiveColor to border
      >
        <div className={cn(
          "flex items-center flex-1 min-w-0",
          (!isMobile && level > 0) ? "gap-2" : "gap-2.5"
        )}>
          <div
            className={cn(
                "rounded-xl flex items-center justify-center relative transition-all duration-300 flex-shrink-0",
                (!isMobile && level > 0) ? "w-8 h-8" : "w-10 h-10"
            )}
            style={{ 
                background: `linear-gradient(135deg, ${effectiveColor} 0%, ${effectiveColor}dd 100%)`,
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.3), 0 3px 0 ${effectiveColor}aa, 0 4px 8px rgba(0,0,0,0.15)`,
                border: `1px solid ${effectiveColor}33`
            }}
          >
            <DynamicIcon name={category.icone} className={cn("text-white drop-shadow-sm", (!isMobile && level > 0) ? "h-4 w-4 text-lg" : "h-5 w-5 text-2xl")} />
          </div>
          <div className="flex-1 min-w-0 py-0.5">
            <p className={cn(
                "leading-[1.2]",
                (!isMobile && level > 0) ? "text-[14px] font-semibold line-clamp-2" : "font-semibold line-clamp-2 break-words"
            )}>{category.nome}</p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {paymentLabel && <span>{paymentLabel}</span>}
            </div>
          </div>
        </div>

        <div className={cn(
          "flex items-center gap-1.5 ml-auto",
          (!isMobile && category.parent_id !== null) && "flex-col justify-center gap-[6px]"
        )}>
          {!isDefault && category.parent_id !== null && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEditCategory(category)}
              className={cn(
                "text-muted-foreground hover:text-foreground",
                (!isMobile && category.parent_id !== null) ? "w-7 h-7 p-0" : "h-8 w-8"
              )}
            >
              <SquarePen className={cn((!isMobile && category.parent_id !== null) ? "h-4 w-4" : "h-4 w-4")} />
            </Button>
          )}

          {!isDefault && category.parent_id !== null && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "text-destructive hover:text-destructive hover:bg-destructive/10",
                    (!isMobile && category.parent_id !== null) ? "w-7 h-7 p-0" : "h-8 w-8"
                  )}
                >
                  <Trash2 className={cn((!isMobile && category.parent_id !== null) ? "h-4 w-4" : "h-4 w-4")} />
                </Button>
              </AlertDialogTrigger>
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
                    <Trash2 className="h-6 w-6 text-destructive" />
                    Confirmar Exclusão
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-center">
                    Tem certeza que deseja excluir a subcategoria{" "}
                    <span className="font-bold text-foreground">"{category.nome}"</span>?
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter
                  className={cn(
                    "flex flex-col sm:flex-row justify-center gap-2 mt-2",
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
                    onClick={() => onDeleteCategory(category.id)}
                    className={cn(
                      "flex-1 rounded-2xl btn-3d font-black text-white border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] text-lg h-11",
                      isMobile && "h-12 text-lg"
                    )}
                    style={{ "--cor-topo": "#FF6B6B", "--cor-base": "#E54D4D" } as any}
                  >
                    Excluir
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}

          {hasSubcategories && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                if (level === 0 && onToggleExpand) {
                  onToggleExpand(category.id);
                } else {
                  setLocalExpanded(prev => !prev);
                }
              }}
              className={cn(
                "h-8 w-8 text-muted-foreground hover:bg-muted/50 hover:text-primary transition-all",
                isExpanded && "text-primary rotate-180"
              )}
            >
              <ChevronDown className="h-5 w-5" strokeWidth={4} />
            </Button>
          )}
        </div>
      </div>
      {isExpanded && hasSubcategories && (
        <div className="flex flex-col gap-2 mt-2 w-full max-w-full">
          {category.subCategories?.map((subCat, index) => (
            <CategoryItem
              key={subCat.id}
              category={subCat}
              onDeleteCategory={onDeleteCategory}
              onEditCategory={onEditCategory}
              level={level + 1}
              initialExpanded={initialExpanded}
              allFlatCategories={allFlatCategories} // Pass down to sub-subcategories
              categoryNumber={`${categoryNumber}.${index + 1}`} // Pass sub-number
              isMobile={isMobile}
            />
          ))}
        </div>
      )}
    </>
  );
};

interface CategoriesListProps {
  categories: HierarchicalCategory[];
  onDeleteCategory: (id: string) => void;
  onEditCategory: (category: AppCategory) => void;
  maxHeight?: string;
  isMobile: boolean;
  allFlatCategories: AppCategory[];
  hideCardWrapper?: boolean;
  hideTitle?: boolean;
  searchTerm?: string;
  onSearchChange?: (value: string) => void;
  selectedCategoryId?: string | null;
  onSelectCategory?: (id: string | null) => void;
}

const CategoriesList = ({
  categories,
  onDeleteCategory,
  onEditCategory,
  maxHeight,
  isMobile,
  allFlatCategories,
  hideCardWrapper = false,
  hideTitle = false,
  searchTerm = "",
  onSearchChange,
  selectedCategoryId: controlledSelectedCategoryId,
  onSelectCategory,
}: CategoriesListProps) => {
  const [internalSelectedCategoryId, setInternalSelectedCategoryId] = useState<string | null>(null);
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null);

  const selectedCategoryId = controlledSelectedCategoryId !== undefined ? controlledSelectedCategoryId : internalSelectedCategoryId;
  const setSelectedCategoryId = (id: string | null) => {
    if (onSelectCategory) {
      onSelectCategory(id);
    } else {
      setInternalSelectedCategoryId(id);
    }
  };


  const effectiveMaxHeight = maxHeight || (isMobile ? "none" : "480px");

  const flatCategories = useMemo(() => {
    const flatten = (cats: HierarchicalCategory[], acc: AppCategory[] = []) => {
      cats.forEach((cat) => {
        acc.push(cat);
        if (cat.subCategories) {
          flatten(cat.subCategories, acc);
        }
      });
      return acc;
    };
    return flatten(categories);
  }, [categories]);

  const filteredCategories = useMemo(() => {
    if (!searchTerm.trim()) {
      return categories.filter((cat) => cat.parent_id === null);
    }

    const term = searchTerm.toLowerCase();
    const categoriesToInclude = new Set<string>();

    flatCategories.forEach((cat) => {
      if (cat.nome.toLowerCase().includes(term)) {
        let currentCat: AppCategory | undefined = cat;
        while (currentCat && !categoriesToInclude.has(currentCat.id)) {
          categoriesToInclude.add(currentCat.id);
          currentCat = flatCategories.find(
            (c) => c.id === currentCat?.parent_id
          );
        }
      }
    });

    const includedFlatCategories = flatCategories.filter((cat) =>
      categoriesToInclude.has(cat.id)
    );

    const buildFilteredHierarchy = (
      flat: AppCategory[]
    ): HierarchicalCategory[] => {
      const map = new Map<string, HierarchicalCategory>();
      const roots: HierarchicalCategory[] = [];

      flat.forEach((cat) => {
        map.set(cat.id, { ...cat, subCategories: [] });
      });

      flat.forEach((cat) => {
        if (cat.parent_id && map.has(cat.parent_id)) {
          const parent = map.get(cat.parent_id);
          if (parent) {
            parent.subCategories?.push(map.get(cat.id)!);
          }
        } else {
          roots.push(map.get(cat.id)!);
        }
      });

      const sortNodes = (nodes: HierarchicalCategory[]) => {
        nodes.sort((a, b) => (a.nome || "").localeCompare(b.nome || ""));
        nodes.forEach((node) => {
          if (node.subCategories && node.subCategories.length > 0) {
            sortNodes(node.subCategories);
          }
        });
      };
      sortNodes(roots);
      return roots;
    };

    return buildFilteredHierarchy(includedFlatCategories);
  }, [searchTerm, flatCategories, categories]);

  // Select first category by default on desktop if none selected
  useEffect(() => {
    if (!isMobile && !selectedCategoryId && filteredCategories.length > 0) {
      setSelectedCategoryId(filteredCategories[0].id);
    }
  }, [isMobile, filteredCategories, selectedCategoryId]);

  // Expansão única na busca mobile: expande apenas o primeiro resultado correspondente
  useEffect(() => {
    if (!isMobile) return;
    if (searchTerm.trim() && filteredCategories.length > 0) {
      setMobileExpandedId(filteredCategories[0].id);
    } else if (!searchTerm.trim()) {
      setMobileExpandedId(null);
    }
  }, [isMobile, searchTerm, filteredCategories]);

  const handleMobileToggleExpand = (id: string) => {
    setMobileExpandedId((prev) => (prev === id ? null : id));
  };

  const activeCategory = useMemo(() => {
    return filteredCategories.find(c => c.id === selectedCategoryId);
  }, [filteredCategories, selectedCategoryId]);



  const renderMobileView = () => (
    <div className="flex flex-col gap-3 pb-4 w-full max-w-full">
      {filteredCategories.map((category) => (
        <div key={category.id} className="w-full max-w-full">
          <CategoryItem
            category={category}
            onDeleteCategory={onDeleteCategory}
            onEditCategory={onEditCategory}
            allFlatCategories={allFlatCategories}
            isMobile={isMobile}
            expandedId={mobileExpandedId}
            onToggleExpand={handleMobileToggleExpand}
          />
        </div>
      ))}
    </div>
  );

  const renderDesktopSubcategoryCard = (sub: HierarchicalCategory, idx: number) => {
    const isDefault = sub.user_id === null;
    const canModify = !isDefault && sub.parent_id !== null;

    return (
      <div
        key={sub.id}
        className="subcategory-soft-3d group flex items-center justify-between gap-2 px-3 py-2 h-[50px] rounded-[12px] w-full min-w-0"
      >
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="w-8 h-8 rounded-[9px] bg-[#F1F5FA]/80 border border-[#E6ECF4] flex items-center justify-center shrink-0">
            <DynamicIcon name={sub.icone} className="h-[19px] w-[19px] text-[18px] leading-none" />
          </div>
          <span className="text-[14px] font-medium text-[#263B63] truncate leading-tight">
            {sub.nome}
          </span>
        </div>

        {canModify && (
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onEditCategory(sub)}
              title="Editar subcategoria"
              aria-label={`Editar ${sub.nome}`}
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <SquarePen className="h-4 w-4" />
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="Excluir subcategoria"
                  aria-label={`Excluir ${sub.nome}`}
                  className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent
                className="sm:max-w-[400px] !pb-4 !rounded-[22px] shadow-none border-none"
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
                    <Trash2 className="h-6 w-6 text-destructive" />
                    Confirmar Exclusão
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-center">
                    Tem certeza que deseja excluir a subcategoria{" "}
                    <span className="font-bold text-foreground">"{sub.nome}"</span>?
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="flex flex-col sm:flex-row justify-center gap-2 mt-2">
                  <AlertDialogCancel
                    className="flex-1 rounded-xl btn-3d font-black !text-[#1E40AF] border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] text-lg mt-0 h-11"
                    style={{ "--cor-topo": "#E0E7FF", "--cor-base": "#C7D2FE" } as any}
                  >
                    Cancelar
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => onDeleteCategory(sub.id)}
                    className="flex-1 rounded-2xl btn-3d font-black text-white border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] text-lg h-11"
                    style={{ "--cor-topo": "#FF6B6B", "--cor-base": "#E54D4D" } as any}
                  >
                    Excluir
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>
    );
  };

  const renderDesktopView = () => {
    const activeColor = activeCategory
      ? getCategoryColor(activeCategory, allFlatCategories)
      : "#2447A5";
    const activeSubCount = activeCategory?.subCategories?.length || 0;

    return (
      <div className="grid grid-cols-[minmax(235px,29.5fr)_minmax(0,70.5fr)] gap-4 h-full items-stretch">
        {/* Painel Central — Categorias Principais */}
        <div className="bg-white rounded-[20px] border border-[#E5EAF1] shadow-[0_2px_10px_rgba(15,23,42,0.04)] p-4 flex flex-col min-w-0 h-full">
          <div className="flex items-center gap-2 mb-3.5 pb-2.5 border-b border-[#F1F5F9] px-0.5">
            <Layers className="h-[19px] w-[19px] text-[#1e3a8a] shrink-0" strokeWidth={2.4} />
            <h2 className="text-[19px] font-extrabold text-[#1e3a8a] tracking-[-0.015em] leading-tight truncate">
              Categorias Principais
            </h2>
          </div>

          {/* Lista vertical compacta (aproveitando toda a altura disponível) */}
          <div
            className="flex flex-col flex-1 overflow-y-auto no-scrollbar divide-y divide-[#F1F5F9]"
            style={{ maxHeight: "500px" }}
          >
            {filteredCategories.length === 0 ? (
              <p className="text-xs text-[#94A3B8] text-center py-8">
                Nenhuma categoria encontrada.
              </p>
            ) : (
              filteredCategories.map((category) => {
                const color = getCategoryColor(category, allFlatCategories);
                const isActive = selectedCategoryId === category.id;
                const subCount = category.subCategories?.length || 0;

                return (
                  <div key={category.id} className="py-1 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId(category.id)}
                      className={cn(
                        "relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[12px] transition-all text-left group/cat",
                        isActive ? "border" : "border border-transparent hover:bg-[#F8FAFC]"
                      )}
                      style={
                        isActive
                          ? {
                              backgroundColor: `${color}14`,
                              borderColor: `${color}40`,
                            }
                          : undefined
                      }
                    >
                      {isActive && (
                        <span
                          className="absolute right-0 top-2 bottom-2 w-[3px] rounded-l-full"
                          style={{ backgroundColor: color }}
                        />
                      )}
                      <div
                        className="w-8 h-8 rounded-[10px] flex items-center justify-center flex-shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${color} 0%, ${color}dd 100%)`,
                          boxShadow: isActive ? `0 2px 8px ${color}33` : "none",
                        }}
                      >
                        <DynamicIcon name={category.icone} className="h-4 w-4 text-white text-[17px] leading-none" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn("font-semibold text-[14px] truncate leading-tight", isActive ? "text-[#263B63]" : "text-[#263B63]/90")}>
                          {category.nome}
                        </p>
                        <p className="text-[11.5px] text-[#94A3B8] font-normal leading-tight mt-0.5">
                          {subCount} {subCount === 1 ? "subcategoria" : "subcategorias"}
                        </p>
                      </div>
                      <ChevronRight
                        className={cn(
                          "h-4 w-4 shrink-0 transition-transform",
                          isActive ? "translate-x-0.5" : "text-[#94A3B8] group-hover/cat:translate-x-0.5"
                        )}
                        style={isActive ? { color } : undefined}
                        strokeWidth={2.2}
                      />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Painel Direito — Subcategorias da Categoria Selecionada */}
        <div className="bg-white rounded-[20px] border border-[#E5EAF1] shadow-[0_2px_10px_rgba(15,23,42,0.04)] p-5 flex flex-col min-w-0">
          {activeCategory ? (
            <>
              <div className="flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-[#E5EAF1]">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${activeColor} 0%, ${activeColor}dd 100%)`,
                      boxShadow: `0 3px 10px ${activeColor}30`,
                    }}
                  >
                    <DynamicIcon name={activeCategory.icone} className="h-5 w-5 text-white text-[20px] leading-none" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <h3 className="text-[20px] font-extrabold text-[#1e3a8a] tracking-[-0.015em] leading-tight truncate">
                      {activeCategory.nome}
                    </h3>
                    <span className="text-[12px] font-normal text-[#94A3B8] leading-tight mt-0.5">
                      Subcategorias vinculadas a esta categoria
                    </span>
                  </div>
                </div>

                <span
                  className="inline-flex items-center px-3 py-1 rounded-full text-[12px] font-semibold shrink-0 tabular-nums"
                  style={{
                    backgroundColor: `${activeColor}18`,
                    color: activeColor,
                  }}
                >
                  {activeSubCount} {activeSubCount === 1 ? "subcategoria" : "subcategorias"}
                </span>
              </div>

              <div
                className="overflow-y-auto no-scrollbar flex-1"
                style={{ maxHeight: "500px" }}
              >
                {activeCategory.subCategories && activeCategory.subCategories.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2.5 pt-0.5 pb-1.5 px-0.5">
                    {activeCategory.subCategories.map((sub, idx) =>
                      renderDesktopSubcategoryCard(sub, idx)
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 text-[#94A3B8] bg-[#F8FAFC] rounded-[14px] border border-dashed border-[#E5EAF1]">
                    <Layers className="h-9 w-9 mb-2 opacity-25" />
                    <p className="text-sm font-medium">Nenhuma subcategoria cadastrada</p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full py-20 text-[#94A3B8]">
              <Layers className="h-9 w-9 mb-2 opacity-25" />
              <p className="text-sm font-medium">
                {searchTerm ? "Nenhuma categoria encontrada." : "Selecione uma categoria"}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  const Container = hideCardWrapper ? "div" : Card;

  return (
    <Container
      className={cn(
        "flex flex-col",
        isMobile ? "h-auto" : "h-full",
        !hideCardWrapper && "p-4 rounded-xl shadow-sm",
        hideCardWrapper && (isMobile ? "p-0" : "p-0")
      )}
    >
      {(isMobile || !hideTitle) && (
        <div className={cn(
          isMobile ? "flex-shrink-0 mb-3" : "sticky top-[-4px] z-30 bg-transparent py-0 mb-[14px] mt-0"
        )}>
          <div className={cn(
            "flex flex-col sm:flex-row sm:items-center gap-2", 
            isMobile ? "mb-0" : "mb-0", 
            !hideTitle ? "justify-between" : "justify-start"
          )}>
            {!hideTitle && (
              <div className="flex items-center gap-2">
                {!isMobile && (
                  <div className="p-2 rounded-full bg-[#374151]/10 flex items-center justify-center">
                    <span className="text-xl">🗃️</span>
                  </div>
                )}
                <h2 className="text-2xl font-extrabold text-[#1e3a8a]" style={{ color: '#1e3a8a' }}>
                  Categorias Cadastradas
                </h2>
              </div>
            )}

            {isMobile && (
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] pointer-events-none" strokeWidth={2.2} />
                <Input
                  type="text"
                  placeholder="Buscar categoria..."
                  value={searchTerm}
                  onChange={(e) => onSearchChange ? onSearchChange(e.target.value) : undefined}
                  className="pl-10 pr-3.5 h-10 w-full rounded-[14px] bg-[#FFFFFF] border border-[#E3E8F0] text-[14px] text-[#263B63] placeholder:text-[#94A3B8] shadow-[inset_0_1.5px_3px_rgba(15,23,42,0.04),0_1px_0_rgba(255,255,255,0.9)] focus-visible:border-[#287ED1] focus-visible:ring-2 focus-visible:ring-[#287ED1]/15 transition-all"
                />
              </div>
            )}
          </div>
        </div>
      )}

      <div 
        className={cn(
          "flex-1",
          isMobile && "overflow-y-auto no-scrollbar"
        )}
      >
        {isMobile ? (
          filteredCategories.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              {searchTerm
                ? "Nenhuma categoria encontrada."
                : "Nenhuma categoria cadastrada ainda."}
            </p>
          ) : (
            renderMobileView()
          )
        ) : (
          renderDesktopView()
        )}
      </div>
    </Container>
  );
};

// Removed level0ItemStyle as we're back to vertical list

export default CategoriesList;

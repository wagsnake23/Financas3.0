import { useState, useMemo, useEffect, useRef } from "react";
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
  Eye,
  EyeOff,
} from "lucide-react";
import { PAYMENT_METHODS } from "@/data/colorPalette";
import { cn } from "@/lib/utils";
import { getCategoryColor, TRANSPORTE_THEME } from "@/lib/categoryColors";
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
  onToggleCategoryActive?: (category: AppCategory) => void;
  level?: number;
  initialExpanded?: boolean; // Control initial expansion state
  allFlatCategories: AppCategory[]; // NEW: Pass all flat categories to find parent color
  categoryNumber?: string; // NEW: Prop for category number
  isMobile: boolean; // Add isMobile prop
}

const TRANSPORTE_PRIMARY_COLOR = TRANSPORTE_THEME.primary;
const TRANSPORTE_SOFT_BG = TRANSPORTE_THEME.softBg;
const TRANSPORTE_BORDER_COLOR = TRANSPORTE_THEME.border;

const isTransporteName = (name?: string | null): boolean => {
  const normalized = (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  return normalized === "transporte";
};

const isTransporteCategory = (
  category: AppCategory,
  allCategories?: AppCategory[]
): boolean => {
  if (category.id === "transporte" || category.parent_id === "transporte") {
    return true;
  }
  if (category.parent_id === null && isTransporteName(category.nome)) {
    return true;
  }
  if (allCategories && category.parent_id) {
    const parent = allCategories.find((c) => c.id === category.parent_id);
    if (parent && (parent.id === "transporte" || isTransporteName(parent.nome))) {
      return true;
    }
  }
  return false;
};

const getCategoriesModuleColor = (
  category: AppCategory,
  allCategories?: AppCategory[]
): string => {
  if (isTransporteCategory(category, allCategories)) {
    return TRANSPORTE_PRIMARY_COLOR;
  }
  return getCategoryColor(category, allCategories);
};

const getMobileCategoryPastelStart = (name: string, fallbackColor: string): string => {
  const normalized = (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (normalized.includes("alimentacao")) return "#FFEFE3";
  if (normalized.includes("educacao")) return "#EAF1FF";
  if (normalized.includes("familia")) return "#FFEBF5";
  if (normalized.includes("financeiro")) return "#FFF5E0";
  if (normalized.includes("lazer")) return "#F5EBFF";
  if (normalized.includes("moradia")) return "#E6F6FC";
  if (normalized.includes("pessoais")) return "#FFEBF2";
  if (normalized.includes("receita") || normalized.includes("investimento")) return "#E7F8EE";
  if (normalized.includes("saude")) return "#FFECEC";
  if (normalized.includes("trabalho")) return "#EEF0FF";
  if (normalized.includes("transporte")) return TRANSPORTE_SOFT_BG;
  return `${fallbackColor}18`;
};

const getMobileCategoryPastelEnd = (name: string, fallbackColor: string): string => {
  const normalized = (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (normalized.includes("alimentacao")) return "#FFF7F0";
  if (normalized.includes("educacao")) return "#F4F8FF";
  if (normalized.includes("familia")) return "#FFF5FA";
  if (normalized.includes("financeiro")) return "#FFFBF0";
  if (normalized.includes("lazer")) return "#FAF5FF";
  if (normalized.includes("moradia")) return "#F2FAFD";
  if (normalized.includes("pessoais")) return "#FFF5F8";
  if (normalized.includes("receita") || normalized.includes("investimento")) return "#F3FCF6";
  if (normalized.includes("saude")) return "#FFF5F5";
  if (normalized.includes("trabalho")) return "#F6F7FF";
  if (normalized.includes("transporte")) return "#F3FBFC";
  return `${fallbackColor}0C`;
};

const getMobileCategoryBodyTint = (name: string, fallbackColor: string): string => {
  const normalized = (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (normalized.includes("alimentacao")) return "#FFFDFA";
  if (normalized.includes("educacao")) return "#FBFCFF";
  if (normalized.includes("familia")) return "#FFFBFD";
  if (normalized.includes("financeiro")) return "#FFFEFA";
  if (normalized.includes("lazer")) return "#FDFCFF";
  if (normalized.includes("moradia")) return "#FAFEFF";
  if (normalized.includes("pessoais")) return "#FFFCFD";
  if (normalized.includes("receita") || normalized.includes("investimento")) return "#FAFFFC";
  if (normalized.includes("saude")) return "#FFFCFC";
  if (normalized.includes("trabalho")) return "#FBFCFF";
  if (normalized.includes("transporte")) return "#FAFEFF";
  return `${fallbackColor}05`;
};

const getCategoryIconBadgeStyle = (color: string): React.CSSProperties => ({
  background: `linear-gradient(160deg, ${color}EB 0%, ${color} 58%, ${color}D9 100%)`,
  border: `1px solid ${color}38`,
  boxShadow: `0 4px 10px -2px ${color}38, 0 1px 2px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.36), inset 0 -1px 0 rgba(15, 23, 42, 0.12)`,
});

const isRedundantCreditCardSubtitle = (cat: AppCategory, paymentLabel: string | null): boolean => {
  if (!paymentLabel) return false;
  if (cat.parent_id !== "obrigacoes_financeiras") return false;
  const normalizedName = (cat.nome || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  return cat.id === "obrigacoes_cartao_credito" || normalizedName === "cartao de credito";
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
  onToggleCategoryActive,
  level = 0,
  initialExpanded = false,
  allFlatCategories,
  categoryNumber,
  isMobile,
  expandedId,
  onToggleExpand,
}: CategoryItemProps & { expandedId?: string | null; onToggleExpand?: (id: string) => void }) => {
  const rawPaymentLabel = getPaymentMethodLabel(category.forma_pagamento);
  const paymentLabel = isRedundantCreditCardSubtitle(category, rawPaymentLabel) ? null : rawPaymentLabel;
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
    return getCategoriesModuleColor(category, allFlatCategories);
  }, [category, allFlatCategories]);
  const isTransporte = useMemo(() => {
    return isTransporteCategory(category, allFlatCategories);
  }, [category, allFlatCategories]);

  // Mobile Soft 3D Premium Accordion Card (somente mobile, level === 0)
  if (isMobile && level === 0) {
    const subCount = category.subCategories?.length || 0;
    const pastelStart = getMobileCategoryPastelStart(category.nome, effectiveColor);
    const pastelEnd = getMobileCategoryPastelEnd(category.nome, effectiveColor);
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
        className="w-full rounded-[16px] overflow-hidden transition-[border-color,box-shadow,background] duration-200 motion-reduce:transition-none antialiased"
        style={{
          background: isExpanded
            ? pastelBody
            : `linear-gradient(90deg, ${pastelStart} 0%, ${pastelEnd} 100%)`,
          border: isTransporte
            ? `1px solid ${TRANSPORTE_BORDER_COLOR}`
            : isExpanded
            ? `1px solid ${effectiveColor}45`
            : `1px solid ${effectiveColor}30`,
          boxShadow: isExpanded
            ? `0 4px 10px -3px ${effectiveColor}14, 0 1px 3px rgba(15, 23, 42, 0.03), inset 0 1px 0 rgba(255, 255, 255, 0.98), inset 0 -1px 0 ${effectiveColor}12`
            : `0 2px 6px -2px ${effectiveColor}10, 0 1px 2px rgba(15, 23, 42, 0.03), inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 ${effectiveColor}10`,
          fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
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
            "flex items-center justify-between gap-2.5 px-3.5 py-3 w-full select-none transition-[filter,background-color] duration-150",
            hasSubcategories && "cursor-pointer active:brightness-[0.97]"
          )}
          style={
            isExpanded
              ? { background: `linear-gradient(90deg, ${pastelStart} 0%, ${pastelEnd} 100%)` }
              : undefined
          }
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div
              className="w-10 h-10 rounded-[12px] flex items-center justify-center relative flex-shrink-0"
              style={getCategoryIconBadgeStyle(effectiveColor)}
            >
              <DynamicIcon name={category.icone} className="text-white h-[21px] w-[21px] text-[22px] leading-none" />
            </div>
            <div className="flex flex-col flex-1 min-w-0 text-left">
              <p className="text-[15px] font-semibold text-[#1E335A] tracking-[-0.015em] leading-tight truncate">
                {category.nome}
              </p>
              <span className="text-[12px] font-medium text-[#64748B] tracking-[-0.005em] leading-tight mt-0.5">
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
              className="flex items-center justify-center shrink-0 p-1 bg-transparent border-none outline-none focus:outline-none"
            >
              <ChevronDown
                className={cn(
                  "h-[22px] w-[22px] transition-transform duration-200 motion-reduce:transition-none",
                  isExpanded ? "rotate-180" : "rotate-0"
                )}
                style={{ color: effectiveColor }}
                strokeWidth={2.75}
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
                className="px-3 pb-2 pt-1 flex flex-col bg-transparent"
                style={{ borderTop: `1px solid ${effectiveColor}20` }}
              >
                {category.subCategories?.map((subCat, subIndex) => {
                  const subIsGlobal = subCat.user_id === null;
                  const subIsInactive = subCat.ativo === false;
                  const rawSubPaymentLabel = getPaymentMethodLabel(subCat.forma_pagamento);
                  const subPaymentLabel = isRedundantCreditCardSubtitle(subCat, rawSubPaymentLabel)
                    ? null
                    : rawSubPaymentLabel;

                  return (
                    <div key={subCat.id} className="w-full min-w-0">
                      {subIndex > 0 && (
                        <div
                          className="mx-2 my-[2px] h-px"
                          style={{ backgroundColor: `${effectiveColor}22` }}
                        />
                      )}
                      <div className="flex items-center justify-between gap-2.5 px-2 py-2.5 w-full min-w-0">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <span
                            className={cn(
                              "w-[30px] h-[30px] flex items-center justify-center shrink-0 transition-opacity",
                              subIsInactive && "opacity-55 grayscale-[25%]"
                            )}
                          >
                            <DynamicIcon
                              name={subCat.icone}
                              className="w-[30px] h-[30px] text-[30px] leading-none shrink-0"
                            />
                          </span>
                          <div className="flex flex-col items-start flex-1 min-w-0">
                            <p
                              className={cn(
                                "text-[14.5px] font-semibold tracking-[-0.01em] leading-[1.3] line-clamp-2 break-words",
                                subIsInactive ? "text-[#7A889B]" : "text-[#1E335A]"
                              )}
                            >
                              {subCat.nome}
                            </p>
                            {subIsInactive && (
                              <span className="mt-1 inline-flex items-center px-2 py-[2px] rounded-full text-[10.5px] font-semibold bg-slate-100/85 border border-slate-200/90 text-[#64748B] leading-tight">
                                Desativada
                              </span>
                            )}
                            {subPaymentLabel && (
                              <span className="text-[11px] text-[#8995A5] font-normal mt-0.5">
                                {subPaymentLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        {subCat.parent_id !== null && (
                          <div className="flex items-center shrink-0">
                            {subIsGlobal ? (
                              onToggleCategoryActive && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleCategoryActive(subCat);
                                  }}
                                  title={subIsInactive ? "Reativar subcategoria" : "Desativar subcategoria"}
                                  aria-label={subIsInactive ? `Reativar ${subCat.nome}` : `Desativar ${subCat.nome}`}
                                  className={cn(
                                    "h-8 w-8 rounded-full bg-transparent border-0 shadow-none transition-[background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 [&>svg]:transition-transform [&>svg]:duration-100 active:[&>svg]:scale-[0.94]",
                                    subIsInactive
                                      ? "text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 active:bg-slate-200/75 focus-visible:ring-slate-400/50"
                                      : "hover:bg-[var(--action-hover-bg)] hover:text-[var(--action-color)] active:bg-[var(--action-active-bg)] focus-visible:ring-[var(--action-ring)]"
                                  )}
                                  style={
                                    !subIsInactive
                                      ? ({
                                          color: effectiveColor,
                                          "--action-color": effectiveColor,
                                          "--action-hover-bg": `${effectiveColor}1A`,
                                          "--action-active-bg": `${effectiveColor}26`,
                                          "--action-ring": `${effectiveColor}55`,
                                        } as React.CSSProperties)
                                      : undefined
                                  }
                                >
                                  {subIsInactive ? (
                                    <EyeOff className="h-[19px] w-[19px] drop-shadow-[0_1px_0.5px_rgba(15,23,42,0.08)]" />
                                  ) : (
                                    <Eye className="h-[19px] w-[19px] drop-shadow-[0_1px_0.8px_rgba(15,23,42,0.14)]" />
                                  )}
                                </Button>
                              )
                            ) : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEditCategory(subCat);
                                }}
                                title="Editar subcategoria"
                                className={cn(
                                  "h-8 w-8 rounded-full bg-transparent border-0 shadow-none transition-[background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 [&>svg]:transition-transform [&>svg]:duration-100 active:[&>svg]:scale-[0.94]",
                                  subIsInactive
                                    ? "text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 active:bg-slate-200/75 focus-visible:ring-slate-400/50"
                                    : "hover:bg-[var(--action-hover-bg)] hover:text-[var(--action-color)] active:bg-[var(--action-active-bg)] focus-visible:ring-[var(--action-ring)]"
                                )}
                                style={
                                  !subIsInactive
                                    ? ({
                                        color: effectiveColor,
                                        "--action-color": effectiveColor,
                                        "--action-hover-bg": `${effectiveColor}1A`,
                                        "--action-active-bg": `${effectiveColor}26`,
                                        "--action-ring": `${effectiveColor}55`,
                                      } as React.CSSProperties)
                                    : undefined
                                }
                                aria-label={`Editar ${subCat.nome}`}
                              >
                                <SquarePen
                                  className={cn(
                                    "h-[19px] w-[19px]",
                                    subIsInactive
                                      ? "drop-shadow-[0_1px_0.5px_rgba(15,23,42,0.08)]"
                                      : "drop-shadow-[0_1px_0.8px_rgba(15,23,42,0.14)]"
                                  )}
                                />
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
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
  onToggleCategoryActive?: (category: AppCategory) => void;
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
  onToggleCategoryActive,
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

  const prevSearchTermRef = useRef(searchTerm);

  // Expansão única na busca mobile: expande apenas quando o termo de busca muda,
  // sem recolher o accordion quando `filteredCategories` atualiza (ex.: ativar/desativar subcategoria)
  useEffect(() => {
    if (!isMobile) return;
    const prevTrimmed = prevSearchTermRef.current.trim();
    const currTrimmed = searchTerm.trim();
    prevSearchTermRef.current = searchTerm;

    if (currTrimmed && filteredCategories.length > 0) {
      if (currTrimmed !== prevTrimmed || !filteredCategories.some((c) => c.id === mobileExpandedId)) {
        setMobileExpandedId(filteredCategories[0].id);
      }
    } else if (!currTrimmed && prevTrimmed) {
      setMobileExpandedId(null);
    }
  }, [isMobile, searchTerm, filteredCategories, mobileExpandedId]);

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
            onToggleCategoryActive={onToggleCategoryActive}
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
    const isGlobal = sub.user_id === null;
    const isSubcategory = sub.parent_id !== null;
    const isInactive = sub.ativo === false;
    const subColor = getCategoriesModuleColor(sub, allFlatCategories);

    return (
      <div
        key={sub.id}
        className={cn(
          "subcategory-soft-3d group flex items-center justify-between gap-2.5 px-3.5 py-2 h-[52px] rounded-[12px] w-full min-w-0 transition-colors",
          isInactive && "!bg-[#F4F6F9] !border-[#E2E8F0] !shadow-none"
        )}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span
            className={cn(
              "w-[30px] h-[30px] flex items-center justify-center shrink-0 transition-opacity",
              isInactive && "opacity-55 grayscale-[25%]"
            )}
          >
            <DynamicIcon name={sub.icone} className="w-[30px] h-[30px] text-[30px] leading-none shrink-0" />
          </span>
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <span
              className={cn(
                "text-[14px] font-semibold tracking-[-0.01em] truncate leading-tight",
                isInactive ? "text-[#64748B]" : "text-[#1E335A]"
              )}
            >
              {sub.nome}
            </span>
            {isInactive && (
              <span className="inline-flex items-center px-1.5 py-[1px] rounded-md text-[10px] font-semibold bg-slate-200/80 text-slate-600 shrink-0 leading-tight">
                Desativada
              </span>
            )}
          </div>
        </div>

        {isSubcategory && (
          <div className="flex items-center shrink-0">
            {isGlobal ? (
              onToggleCategoryActive && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onToggleCategoryActive(sub)}
                  title={isInactive ? "Reativar subcategoria" : "Desativar subcategoria"}
                  aria-label={isInactive ? `Reativar ${sub.nome}` : `Desativar ${sub.nome}`}
                  className={cn(
                    "h-9 w-9 rounded-full transition-colors duration-150",
                    isInactive
                      ? "text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 active:bg-slate-200/70"
                      : "hover:bg-[var(--action-hover-bg)] active:bg-[var(--action-hover-bg)]"
                  )}
                  style={
                    !isInactive
                      ? ({
                          color: subColor,
                          "--action-hover-bg": `${subColor}1A`,
                        } as React.CSSProperties)
                      : undefined
                  }
                >
                  {isInactive ? (
                    <EyeOff className="h-[19px] w-[19px]" strokeWidth={2} />
                  ) : (
                    <Eye className="h-[19px] w-[19px]" strokeWidth={2} />
                  )}
                </Button>
              )
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onEditCategory(sub)}
                title="Editar subcategoria"
                aria-label={`Editar ${sub.nome}`}
                className={cn(
                  "h-9 w-9 rounded-full transition-colors duration-150",
                  isInactive
                    ? "text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 active:bg-slate-200/70"
                    : "hover:bg-[var(--action-hover-bg)] active:bg-[var(--action-hover-bg)]"
                )}
                style={
                  !isInactive
                    ? ({
                        color: subColor,
                        "--action-hover-bg": `${subColor}1A`,
                      } as React.CSSProperties)
                    : undefined
                }
              >
                <SquarePen className="h-[19px] w-[19px]" strokeWidth={2} />
              </Button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderDesktopView = () => {
    const activeColor = activeCategory
      ? getCategoriesModuleColor(activeCategory, allFlatCategories)
      : "#2447A5";
    const activeIsTransporte = activeCategory
      ? isTransporteCategory(activeCategory, allFlatCategories)
      : false;
    const activeSubCount = activeCategory?.subCategories?.length || 0;

    return (
      <div
        className="grid grid-cols-[minmax(235px,29.5fr)_minmax(0,70.5fr)] gap-4 h-full items-stretch antialiased"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}
      >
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
                const color = getCategoriesModuleColor(category, allFlatCategories);
                const isTransporte = isTransporteCategory(category, allFlatCategories);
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
                              backgroundColor: isTransporte ? TRANSPORTE_SOFT_BG : `${color}14`,
                              borderColor: isTransporte ? TRANSPORTE_BORDER_COLOR : `${color}40`,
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
                        style={getCategoryIconBadgeStyle(color)}
                      >
                        <DynamicIcon name={category.icone} className="h-[17px] w-[17px] text-white text-[18px] leading-none" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn("font-bold text-[14px] tracking-[-0.015em] truncate leading-tight", isActive ? "text-[#1E335A]" : "text-[#1E335A]/90")}>
                          {category.nome}
                        </p>
                        <p className="text-[11.5px] text-[#64748B] font-medium tracking-[-0.005em] leading-tight mt-0.5">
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
                    style={getCategoryIconBadgeStyle(activeColor)}
                  >
                    <DynamicIcon name={activeCategory.icone} className="h-[21px] w-[21px] text-white text-[22px] leading-none" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <h3 className="text-[20px] font-bold text-[#1E3A8A] tracking-[-0.02em] leading-tight truncate">
                      {activeCategory.nome}
                    </h3>
                    <span className="text-[12px] font-medium text-[#64748B] tracking-[-0.005em] leading-tight mt-0.5">
                      Subcategorias vinculadas a esta categoria
                    </span>
                  </div>
                </div>

                <span
                  className="inline-flex items-center px-3 py-1 rounded-full text-[12px] font-semibold shrink-0 tabular-nums"
                  style={{
                    backgroundColor: activeIsTransporte ? TRANSPORTE_SOFT_BG : `${activeColor}18`,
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

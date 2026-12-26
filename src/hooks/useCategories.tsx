import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppCategory } from "@/types/finance";

const FINANCEIRO_PARENT_ID = "obrigacoes_financeiras";
const RENEGOCIACAO_CANONICAL_ID = "obrigacoes_renegociacao";
const FAMILIA_PARENT_ID = "familia_filhos";
const FAMILIA_PRESENTE_ANIVERSARIO_ID = "familia_presentes_aniversario";
const EDUCACAO_PARENT_ID = "educacao";
const MATERIAL_ESCOLAR_LEGACY_ID = "familia_roupas_material_escolar";
const EDUCACAO_COR = "#2563EB";

const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const DEPRECATED_PERMANENT_FINANCE_SUBCATEGORIES = new Set([
  "dividas do cartao de credito",
  "emprestimo bancario",
  "emprestimos pessoais",
]);

const LEGACY_RENEGOCIACAO_NAMES = new Set([
  "renegociacao / parcelamentos",
  "renegociacao/parcelamentos",
]);

export function isCategoryActive(cat: AppCategory): boolean {
  return cat.ativo !== false;
}

export function normalizePermanentCategory(cat: AppCategory): AppCategory {
  const baseCat: AppCategory = {
    ...cat,
    ativo: cat.ativo !== false,
  };

  if (baseCat.user_id !== null) {
    return baseCat;
  }

  const normalized = normalizeText(baseCat.nome || "");

  if (baseCat.parent_id === FINANCEIRO_PARENT_ID && LEGACY_RENEGOCIACAO_NAMES.has(normalized)) {
    return { ...baseCat, nome: "Renegociação" };
  }

  // Normaliza o nome legado "Roupas e material escolar" para "Material escolar" em Educação
  // sem sobrescrever futuras edições personalizadas do usuário.
  if (normalized === "roupas e material escolar") {
    return {
      ...baseCat,
      nome: "Material escolar",
      parent_id: EDUCACAO_PARENT_ID,
      cor: EDUCACAO_COR,
    };
  }

  return baseCat;
}

const DEPRECATED_PERMANENT_FAMILIA_SUBCATEGORIES = new Set([
  "presente de aniversario",
  "presentes de aniversario",
  "presentes de aniversario ou datas comemorativas",
]);

export function isDeprecatedPermanentFamiliaSubcategory(cat: AppCategory): boolean {
  if (cat.user_id !== null || cat.parent_id !== FAMILIA_PARENT_ID) {
    return false;
  }

  return (
    cat.id === FAMILIA_PRESENTE_ANIVERSARIO_ID ||
    DEPRECATED_PERMANENT_FAMILIA_SUBCATEGORIES.has(normalizeText(cat.nome || ""))
  );
}

export function isDeprecatedPermanentFinanceSubcategory(cat: AppCategory): boolean {
  if (cat.user_id !== null || cat.parent_id !== FINANCEIRO_PARENT_ID) {
    return false;
  }

  return DEPRECATED_PERMANENT_FINANCE_SUBCATEGORIES.has(normalizeText(cat.nome || ""));
}

/**
 * Filtra subcategorias desativadas (`ativo === false`), subcategorias permanentes descontinuadas
 * e evita duplicidade de "Renegociação", preservando sempre categorias criadas pelo usuário ativas
 * e qualquer `preserveCategoryId` histórico (ex.: edição de lançamento antigo).
 */
export function filterSelectableCategories(
  categories: AppCategory[],
  preserveCategoryId?: string | null,
  options?: { includeInactive?: boolean }
): AppCategory[] {
  const includeInactive = options?.includeInactive === true;
  const hasCanonicalRenegociacao = categories.some(
    (cat) =>
      cat.user_id === null &&
      cat.parent_id === FINANCEIRO_PARENT_ID &&
      cat.id === RENEGOCIACAO_CANONICAL_ID
  );

  let permanentRenegociacaoSeen = false;

  return categories.filter((cat) => {
    if (preserveCategoryId && cat.id === preserveCategoryId) {
      return true;
    }

    if (!includeInactive && !isCategoryActive(cat)) {
      return false;
    }

    if (
      isDeprecatedPermanentFinanceSubcategory(cat) ||
      isDeprecatedPermanentFamiliaSubcategory(cat)
    ) {
      return false;
    }

    if (
      cat.user_id === null &&
      cat.parent_id === FINANCEIRO_PARENT_ID &&
      normalizeText(cat.nome || "") === "renegociacao"
    ) {
      if (hasCanonicalRenegociacao) {
        return cat.id === RENEGOCIACAO_CANONICAL_ID;
      }
      if (permanentRenegociacaoSeen) {
        return false;
      }
      permanentRenegociacaoSeen = true;
    }

    return true;
  });
}

export function useCategories(userId: string | undefined) {
  return useQuery<AppCategory[]>({
    queryKey: ["categories", userId],
    queryFn: async () => {
      if (!userId) return [];

      const [categoriesRes, preferencesRes] = await Promise.all([
        supabase
          .from("categorias")
          .select("*")
          .or(`user_id.eq.${userId},user_id.is.null`)
          .order("nome"),
        supabase
          .from("user_category_preferences")
          .select("category_id, ativo")
          .eq("user_id", userId),
      ]);

      if (categoriesRes.error) throw categoriesRes.error;

      // Caso a tabela `user_category_preferences` ainda não exista antes da migration,
      // todas as subcategorias globais permanecem ativas por padrão.
      const globalPreferencesMap = new Map<string, boolean>();
      if (!preferencesRes.error && Array.isArray(preferencesRes.data)) {
        for (const pref of preferencesRes.data) {
          globalPreferencesMap.set(pref.category_id, pref.ativo !== false);
        }
      }

      return ((categoriesRes.data as AppCategory[]) || []).map((cat) => {
        const normalized = normalizePermanentCategory(cat);
        if (normalized.user_id === null) {
          return {
            ...normalized,
            ativo: globalPreferencesMap.has(normalized.id)
              ? globalPreferencesMap.get(normalized.id)!
              : true,
          };
        }
        return {
          ...normalized,
          ativo: normalized.ativo !== false,
        };
      });
    },
    enabled: !!userId,
  });
}

-- Sincronização segura das subcategorias permanentes da categoria Financeiro (obrigacoes_financeiras)
-- Preserva integralmente lançamentos históricos, chaves estrangeiras e RLS/permissões.

BEGIN;

-- 1. Renomear "Renegociação / Parcelamentos" -> "Renegociação" somente se não gerar duplicidade
--    com a subcategoria canônica `obrigacoes_renegociacao`.
UPDATE public.categorias
SET nome = 'Renegociação',
    updated_at = NOW()
WHERE user_id IS NULL
  AND parent_id = 'obrigacoes_financeiras'
  AND lower(trim(nome)) IN ('renegociação / parcelamentos', 'renegociacao / parcelamentos')
  AND NOT EXISTS (
    SELECT 1
    FROM public.categorias c_canon
    WHERE c_canon.user_id IS NULL
      AND c_canon.parent_id = 'obrigacoes_financeiras'
      AND c_canon.id = 'obrigacoes_renegociacao'
      AND c_canon.id <> public.categorias.id
  );

-- 2. Se houver registro legado duplicado "Renegociação / Parcelamentos" coexistindo com
--    `obrigacoes_renegociacao`, remover o duplicado APENAS se não houver nenhuma referência
--    em despesas, metas, orcamentos, receitas ou subcategorias filhas.
DELETE FROM public.categorias c
WHERE c.user_id IS NULL
  AND c.parent_id = 'obrigacoes_financeiras'
  AND c.id <> 'obrigacoes_renegociacao'
  AND lower(trim(c.nome)) IN ('renegociação / parcelamentos', 'renegociacao / parcelamentos')
  AND EXISTS (
    SELECT 1
    FROM public.categorias c_canon
    WHERE c_canon.user_id IS NULL
      AND c_canon.parent_id = 'obrigacoes_financeiras'
      AND c_canon.id = 'obrigacoes_renegociacao'
  )
  AND NOT EXISTS (SELECT 1 FROM public.despesas d WHERE d.categoria_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM public.metas m WHERE m.categoria_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM public.orcamentos o WHERE o.categoria_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM public.receitas r WHERE r.tipo_receita_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM public.categorias child WHERE child.parent_id = c.id);

-- 3. Remover as 3 subcategorias permanentes descontinuadas da categoria Financeiro
--    EXCLUSIVAMENTE se não possuírem nenhum lançamento ou vínculo histórico.
--    Caso alguma possua histórico, o registro é mantido no banco para preservar integridade
--    referencial e ocultado apenas das listas de seleção no frontend (`filterSelectableCategories`).
DELETE FROM public.categorias c
WHERE c.user_id IS NULL
  AND c.parent_id = 'obrigacoes_financeiras'
  AND lower(trim(c.nome)) IN (
    'dívidas do cartão de crédito',
    'dividas do cartao de credito',
    'empréstimo bancário',
    'emprestimo bancario',
    'empréstimos pessoais',
    'emprestimos pessoais'
  )
  AND NOT EXISTS (SELECT 1 FROM public.despesas d WHERE d.categoria_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM public.metas m WHERE m.categoria_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM public.orcamentos o WHERE o.categoria_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM public.receitas r WHERE r.tipo_receita_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM public.categorias child WHERE child.parent_id = c.id);

COMMIT;

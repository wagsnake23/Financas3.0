-- Reorganização segura das subcategorias permanentes de Família (`familia_filhos`) e Educação (`educacao`)
-- 1) Transfere `Roupas e material escolar` (id: `familia_roupas_material_escolar`) de Família para Educação,
--    renomeando para `Material escolar` e preservando o ID original, o ícone original e todo o histórico financeiro.
-- 2) Cria uma nova subcategoria permanente independente `Vestuário` (id: `familia_vestuario`) em Família,
--    sem alterar a subcategoria `Vestuário` já existente em Pessoais (`pessoais_roupas`).
-- Não exclui registros históricos e não altera RLS ou permissões.

BEGIN;

-- 1. Transferir e renomear `Roupas e material escolar` -> `Material escolar` sob Educação (`educacao`),
--    preservando o ID original (`familia_roupas_material_escolar`) e o ícone atual.
UPDATE public.categorias
SET nome = 'Material escolar',
    parent_id = 'educacao',
    cor = COALESCE(
      (SELECT cor FROM public.categorias WHERE id = 'educacao' LIMIT 1),
      '#2563EB'
    ),
    updated_at = NOW()
WHERE user_id IS NULL
  AND (
    id = 'familia_roupas_material_escolar'
    OR (
      parent_id = 'familia_filhos'
      AND lower(trim(nome)) = 'roupas e material escolar'
    )
  )
  AND NOT EXISTS (
    SELECT 1
    FROM public.categorias c_existing
    WHERE c_existing.user_id IS NULL
      AND c_existing.parent_id = 'educacao'
      AND lower(trim(c_existing.nome)) = 'material escolar'
      AND c_existing.id <> public.categorias.id
  );

-- 2. Criar a nova subcategoria permanente independente `Vestuário` em Família (`familia_filhos`),
--    preservando integralmente a subcategoria `Vestuário` existente em Pessoais (`pessoais_roupas`).
INSERT INTO public.categorias (
  id,
  nome,
  icone,
  cor,
  parent_id,
  user_id
)
SELECT
  'familia_vestuario',
  'Vestuário',
  COALESCE(
    (
      SELECT icone
      FROM public.categorias
      WHERE user_id IS NULL
        AND parent_id = 'pessoais'
        AND (
          id = 'pessoais_roupas'
          OR lower(trim(nome)) IN ('vestuário', 'vestuario', 'roupas')
        )
      LIMIT 1
    ),
    'Shirt'
  ),
  COALESCE(
    (SELECT cor FROM public.categorias WHERE id = 'familia_filhos' LIMIT 1),
    '#FF5A7A'
  ),
  'familia_filhos',
  NULL
WHERE EXISTS (
  SELECT 1
  FROM public.categorias
  WHERE id = 'familia_filhos'
)
AND NOT EXISTS (
  SELECT 1
  FROM public.categorias
  WHERE user_id IS NULL
    AND parent_id = 'familia_filhos'
    AND (
      id = 'familia_vestuario'
      OR lower(trim(nome)) IN ('vestuário', 'vestuario')
    )
)
ON CONFLICT (id) DO NOTHING;

COMMIT;

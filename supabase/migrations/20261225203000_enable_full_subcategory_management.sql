
BEGIN;

-- ============================================================
-- 1. PROTEÇÃO DAS CATEGORIAS
-- ============================================================
-- Globais (user_id IS NULL): imutáveis.
-- Personalizadas: alterações somente pelo proprietário.
-- Subcategorias personalizadas só podem pertencer a uma
-- categoria principal global ou do próprio proprietário.

CREATE OR REPLACE FUNCTION public.guard_categorias_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_parent_user_id UUID;
    v_parent_parent_id TEXT;
BEGIN
    -- Bloqueia UPDATE e DELETE de qualquer registro global.
    IF TG_OP IN ('UPDATE', 'DELETE')
       AND OLD.user_id IS NULL THEN
        RAISE EXCEPTION
            'Categorias globais são imutáveis e não podem ser alteradas ou excluídas.';
    END IF;

    -- Não permite transferir uma categoria para outro usuário.
    IF TG_OP = 'UPDATE'
       AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
        RAISE EXCEPTION
            'Não é permitido alterar o proprietário da categoria.';
    END IF;

    -- Valida a categoria principal de destino.
    IF NEW.user_id IS NOT NULL AND NEW.parent_id IS NOT NULL THEN

        SELECT c.user_id, c.parent_id
        INTO v_parent_user_id, v_parent_parent_id
        FROM public.categorias c
        WHERE c.id = NEW.parent_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'Categoria principal não encontrada.';
        END IF;

        IF v_parent_parent_id IS NOT NULL THEN
            RAISE EXCEPTION
                'Uma subcategoria não pode ser utilizada como categoria principal.';
        END IF;

        IF v_parent_user_id IS NOT NULL
           AND v_parent_user_id <> NEW.user_id THEN
            RAISE EXCEPTION
                'A categoria principal pertence a outro usuário.';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_categorias_mutation
ON public.categorias;

CREATE TRIGGER trg_guard_categorias_mutation
BEFORE INSERT OR UPDATE OR DELETE
ON public.categorias
FOR EACH ROW
EXECUTE FUNCTION public.guard_categorias_mutation();


-- ============================================================
-- 2. POLÍTICAS RLS DE CATEGORIAS
-- ============================================================
-- Preserva SELECT e INSERT existentes.
-- Permite editar/excluir somente categorias personalizadas
-- pertencentes ao usuário autenticado.
-- A proteção das categorias globais também é feita pelo trigger.

ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can update their own categories"
ON public.categorias;

CREATE POLICY "Users can update their own categories"
ON public.categorias
FOR UPDATE
TO authenticated
USING (
    auth.uid() IS NOT NULL
    AND user_id IS NOT NULL
    AND user_id = (SELECT auth.uid())
)
WITH CHECK (
    auth.uid() IS NOT NULL
    AND user_id IS NOT NULL
    AND user_id = (SELECT auth.uid())
);

DROP POLICY IF EXISTS "Users can delete their own categories"
ON public.categorias;

CREATE POLICY "Users can delete their own categories"
ON public.categorias
FOR DELETE
TO authenticated
USING (
    auth.uid() IS NOT NULL
    AND user_id IS NOT NULL
    AND user_id = (SELECT auth.uid())
);


-- ============================================================
-- 3. PREFERÊNCIAS INDIVIDUAIS DE SUBCATEGORIAS GLOBAIS
-- ============================================================
-- Ausência de registro = categoria ativa.
-- Cada usuário controla somente suas próprias preferências.

CREATE TABLE IF NOT EXISTS public.user_category_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    category_id TEXT NOT NULL
        REFERENCES public.categorias(id) ON DELETE CASCADE,

    ativo BOOLEAN NOT NULL DEFAULT true,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT user_category_preferences_user_category_unique
        UNIQUE (user_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_user_category_preferences_user_id
ON public.user_category_preferences(user_id);

DROP TRIGGER IF EXISTS set_user_category_preferences_updated_at
ON public.user_category_preferences;

CREATE TRIGGER set_user_category_preferences_updated_at
BEFORE UPDATE ON public.user_category_preferences
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.user_category_preferences
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_category_preferences FROM PUBLIC;
REVOKE ALL ON TABLE public.user_category_preferences FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.user_category_preferences
TO authenticated;


-- ============================================================
-- 4. RLS DAS PREFERÊNCIAS INDIVIDUAIS
-- ============================================================

DROP POLICY IF EXISTS "Users can view their own category preferences"
ON public.user_category_preferences;

CREATE POLICY "Users can view their own category preferences"
ON public.user_category_preferences
FOR SELECT
TO authenticated
USING (
    auth.uid() IS NOT NULL
    AND user_id = (SELECT auth.uid())
);

DROP POLICY IF EXISTS "Users can insert their own global subcategory preferences"
ON public.user_category_preferences;

CREATE POLICY "Users can insert their own global subcategory preferences"
ON public.user_category_preferences
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() IS NOT NULL
    AND user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.categorias c
        WHERE c.id = category_id
          AND c.user_id IS NULL
          AND c.parent_id IS NOT NULL
    )
);

DROP POLICY IF EXISTS "Users can update their own global subcategory preferences"
ON public.user_category_preferences;

CREATE POLICY "Users can update their own global subcategory preferences"
ON public.user_category_preferences
FOR UPDATE
TO authenticated
USING (
    auth.uid() IS NOT NULL
    AND user_id = (SELECT auth.uid())
)
WITH CHECK (
    auth.uid() IS NOT NULL
    AND user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.categorias c
        WHERE c.id = category_id
          AND c.user_id IS NULL
          AND c.parent_id IS NOT NULL
    )
);

DROP POLICY IF EXISTS "Users can delete their own category preferences"
ON public.user_category_preferences;

CREATE POLICY "Users can delete their own category preferences"
ON public.user_category_preferences
FOR DELETE
TO authenticated
USING (
    auth.uid() IS NOT NULL
    AND user_id = (SELECT auth.uid())
);


-- ============================================================
-- 5. CONSULTA DE REFERÊNCIAS DE UMA SUBCATEGORIA PERSONALIZADA
-- ============================================================
-- SECURITY INVOKER: respeita as permissões e o RLS do usuário.
-- Não expõe registros de outros usuários.

CREATE OR REPLACE FUNCTION public.check_category_references(
    p_category_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_uid UUID := auth.uid();

    v_despesas INTEGER := 0;
    v_receitas INTEGER := 0;
    v_metas INTEGER := 0;
    v_orcamentos INTEGER := 0;
    v_subcategorias INTEGER := 0;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Não autenticado.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.categorias
        WHERE id = p_category_id
          AND user_id = v_uid
          AND parent_id IS NOT NULL
    ) THEN
        RAISE EXCEPTION
            'Subcategoria personalizada não encontrada ou sem permissão.';
    END IF;

    SELECT COUNT(*) INTO v_despesas
    FROM public.despesas
    WHERE categoria_id = p_category_id
      AND user_id = v_uid;

    SELECT COUNT(*) INTO v_receitas
    FROM public.receitas
    WHERE tipo_receita_id = p_category_id
      AND user_id = v_uid;

    SELECT COUNT(*) INTO v_metas
    FROM public.metas
    WHERE categoria_id = p_category_id
      AND user_id = v_uid;

    SELECT COUNT(*) INTO v_orcamentos
    FROM public.orcamentos
    WHERE categoria_id = p_category_id
      AND user_id = v_uid;

    SELECT COUNT(*) INTO v_subcategorias
    FROM public.categorias
    WHERE parent_id = p_category_id
      AND user_id = v_uid;

    RETURN jsonb_build_object(
        'despesas', v_despesas,
        'receitas', v_receitas,
        'metas', v_metas,
        'orcamentos', v_orcamentos,
        'subcategorias', v_subcategorias,
        'total',
            v_despesas
            + v_receitas
            + v_metas
            + v_orcamentos
            + v_subcategorias
    );
END;
$$;

REVOKE ALL
ON FUNCTION public.check_category_references(TEXT)
FROM PUBLIC, anon, service_role;

GRANT EXECUTE
ON FUNCTION public.check_category_references(TEXT)
TO authenticated;


-- ============================================================
-- 6. EXCLUSÃO SEGURA DE SUBCATEGORIA PERSONALIZADA
-- ============================================================
-- Bloqueia categorias globais, categorias de terceiros
-- e subcategorias que possuam referências.
-- A FK continua sendo a proteção final contra concorrência.

CREATE OR REPLACE FUNCTION public.delete_user_subcategory(
    p_category_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_cat RECORD;
    v_refs JSONB;
    v_total INTEGER;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Não autenticado.';
    END IF;

    SELECT id, user_id, parent_id
    INTO v_cat
    FROM public.categorias
    WHERE id = p_category_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Subcategoria não encontrada.';
    END IF;

    IF v_cat.user_id IS NULL THEN
        RAISE EXCEPTION
            'Categorias globais não podem ser excluídas.';
    END IF;

    IF v_cat.user_id <> v_uid THEN
        RAISE EXCEPTION
            'Sem permissão para excluir categoria de outro usuário.';
    END IF;

    IF v_cat.parent_id IS NULL THEN
        RAISE EXCEPTION
            'Esta função permite excluir somente subcategorias.';
    END IF;

    v_refs := public.check_category_references(p_category_id);

    v_total := COALESCE((v_refs->>'total')::INTEGER, 0);

    IF v_total > 0 THEN
        RETURN jsonb_build_object(
            'deleted', false,
            'blocked', true,
            'references', v_refs
        );
    END IF;

    BEGIN
        DELETE FROM public.categorias
        WHERE id = p_category_id
          AND user_id = v_uid
          AND parent_id IS NOT NULL;

    EXCEPTION
        WHEN foreign_key_violation THEN
            RETURN jsonb_build_object(
                'deleted', false,
                'blocked', true,
                'references', v_refs
            );
    END;

    RETURN jsonb_build_object(
        'deleted', true,
        'blocked', false,
        'references', v_refs
    );
END;
$$;

REVOKE ALL
ON FUNCTION public.delete_user_subcategory(TEXT)
FROM PUBLIC, anon, service_role;

GRANT EXECUTE
ON FUNCTION public.delete_user_subcategory(TEXT)
TO authenticated;


COMMIT;

-- Migration: Add icone to public.cartoes
-- Description: Adiciona coluna opcional de texto para armazenar o emoji do cartão de crédito

ALTER TABLE public.cartoes
ADD COLUMN IF NOT EXISTS icone text DEFAULT '💳';

-- Atualiza cartões existentes que estejam com icone nulo
UPDATE public.cartoes
SET icone = '💳'
WHERE icone IS NULL;

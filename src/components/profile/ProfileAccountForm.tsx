import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/contexts/ToastContext";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { User as SupabaseUser } from "@supabase/supabase-js";
import { User as UserIcon, Save } from "lucide-react";

const profileSchema = z.object({
  nome: z.string().min(2, "O nome deve ter no mínimo 2 caracteres"),
  apelido: z.string().max(15, "O apelido pode ter no máximo 15 caracteres.").optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface ProfileFormProps {
  profile: any;
  user: SupabaseUser;
}

export function ProfileAccountForm({ profile, user }: ProfileFormProps) {
  const queryClient = useQueryClient();
  const { showSuccessToast, showErrorToast } = useToast();
  const [isUpdating, setIsUpdating] = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      nome: profile?.nome || "",
      apelido: profile?.apelido || "",
    },
  });

  const lastSyncedRef = useRef<{ userId: string; nome: string; apelido: string } | null>(
    profile
      ? {
          userId: user.id,
          nome: profile.nome || "",
          apelido: profile.apelido || "",
        }
      : null
  );

  useEffect(() => {
    const isDifferentUser =
      lastSyncedRef.current !== null && lastSyncedRef.current.userId !== user.id;

    if (!profile) {
      if (isDifferentUser) {
        form.reset({ nome: "", apelido: "" });
        lastSyncedRef.current = null;
      }
      return;
    }

    const nextNome = profile.nome || "";
    const nextApelido = profile.apelido || "";

    const alreadySynced =
      lastSyncedRef.current !== null &&
      lastSyncedRef.current.userId === user.id &&
      lastSyncedRef.current.nome === nextNome &&
      lastSyncedRef.current.apelido === nextApelido;

    if (alreadySynced) return;

    if (isDifferentUser || !form.formState.isDirty) {
      form.reset({
        nome: nextNome,
        apelido: nextApelido,
      });
      lastSyncedRef.current = {
        userId: user.id,
        nome: nextNome,
        apelido: nextApelido,
      };
    }
  }, [user.id, profile, profile?.nome, profile?.apelido, form]);

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      setIsUpdating(true);
      
      const apelidoFormatado = values.apelido?.trim();

      const { error } = await supabase
        .from("profiles")
        .update({
          nome: values.nome,
          apelido: apelidoFormatado || null,
        })
        .eq("id", user.id);

      if (error) throw error;

      // Update auth user metadata so the layout uses the updated name if needed
      await supabase.auth.updateUser({
        data: { nome: values.nome }
      });

      const savedApelido = apelidoFormatado || "";

      form.reset({
        nome: values.nome,
        apelido: savedApelido,
      });
      lastSyncedRef.current = {
        userId: user.id,
        nome: values.nome,
        apelido: savedApelido,
      };

      queryClient.invalidateQueries({ queryKey: ["profile"] });
      showSuccessToast("Perfil atualizado com sucesso!");
    } catch (error: any) {
      console.error(error);
      showErrorToast("Erro ao atualizar o perfil.");
    } finally {
      setIsUpdating(false);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Indisponível";
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(dateString));
  };

  const editableInputClass =
    "h-12 rounded-[14px] bg-white border border-[#DCE6F3] shadow-[inset_0_1px_2px_rgba(15,23,42,0.035),0_1px_0_rgba(255,255,255,0.9)] text-[#1E293B] placeholder:text-slate-400 text-[14.5px] font-semibold tracking-normal focus-visible:ring-2 focus-visible:ring-[#3B82F6]/25 focus-visible:border-[#60A5FA] focus-visible:ring-offset-0 transition-colors";

  const readonlyInputClass =
    "h-12 rounded-[14px] bg-[#F4F8FD] border border-[#DFE9F6] shadow-[inset_0_1px_2px_rgba(30,58,138,0.03)] text-[#2D4F8E] cursor-default text-[14.5px] font-medium tracking-normal tabular-nums focus-visible:ring-0 focus-visible:ring-offset-0";

  const labelClass =
    "text-[13px] font-semibold text-[#1E3A8A]/90 tracking-[-0.005em] flex items-center gap-1.5";

  return (
    <div className="w-full md:flex md:flex-col md:flex-1" style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}>
      <div className="flex items-center gap-3 mb-8 md:mb-6">
        <div
          className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            background: "linear-gradient(180deg, #F0F6FF 0%, #E1EEFF 100%)",
            border: "1px solid rgba(59, 130, 246, 0.16)",
            boxShadow:
              "0 2px 6px -2px rgba(37, 99, 235, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.90)",
          }}
        >
          <UserIcon className="w-[19px] h-[19px] text-[#2563EB]" strokeWidth={2.2} />
        </div>
        <h2 className="text-[20px] font-bold text-[#1E3A8A] tracking-[-0.02em] leading-tight">
          Informações Pessoais
        </h2>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 md:space-y-4 md:flex md:flex-col md:flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-5">
            <FormField
              control={form.control}
              name="nome"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelClass}>
                    📝 Nome Completo <span className="text-rose-500">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Seu nome completo" 
                      className={editableInputClass}
                      {...field} 
                    />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="apelido"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={labelClass}>
                  🏷️ Apelido <span className="text-slate-400 font-medium text-[12px]">(Opcional)</span>
                </FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input 
                      placeholder="Como prefere ser chamado" 
                      maxLength={15}
                      className={`${editableInputClass} pr-16`}
                      {...field} 
                    />
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400 tabular-nums select-none pointer-events-none">
                      {(field.value || "").length} / 15
                    </div>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-5">
          <FormItem>
            <FormLabel className={labelClass}>
              📧 Email
            </FormLabel>
            <FormControl>
              <Input 
                value={user.email} 
                readOnly 
                className={readonlyInputClass}
              />
            </FormControl>
          </FormItem>

          <FormItem>
            <FormLabel className={labelClass}>
              🎂 Data de Cadastro
            </FormLabel>
            <FormControl>
              <Input 
                value={user.created_at ? new Intl.DateTimeFormat("pt-BR").format(new Date(user.created_at)) : "Indisponível"} 
                readOnly 
                className={readonlyInputClass}
              />
            </FormControl>
          </FormItem>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-5">
          <FormItem>
            <FormLabel className={labelClass}>
              ⏱️ Último Acesso
            </FormLabel>
            <FormControl>
              <Input 
                value={formatDate(user.last_sign_in_at)} 
                readOnly 
                className={readonlyInputClass}
              />
            </FormControl>
          </FormItem>
        </div>

        <div className="flex md:justify-end !mt-8 md:!mt-auto md:pt-5">
          <Button 
            type="submit" 
            disabled={isUpdating}
            className="w-full md:w-auto h-12 px-8 rounded-[16px] text-white font-semibold text-[16px] tracking-[-0.01em] border-none transition-all hover:-translate-y-[1px] active:translate-y-[0.5px] active:scale-[0.99] antialiased"
            style={{
              background: "linear-gradient(180deg, #3B82F6 0%, #2563EB 55%, #1D58C8 100%)",
              boxShadow:
                "0 4px 12px -2px rgba(37, 99, 235, 0.28), 0 1px 2px rgba(29, 88, 200, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.30), inset 0 -1px 0 rgba(15, 23, 42, 0.12)",
              fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            }}
          >
            <Save className="w-[18px] h-[18px] mr-2 text-white shrink-0" strokeWidth={2.2} />
            {isUpdating ? "Salvando..." : "Salvar Alterações"}
          </Button>
        </div>
      </form>
    </Form>
    </div>
  );
}

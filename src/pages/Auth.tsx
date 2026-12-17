import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useToast } from "@/contexts/ToastContext";
import { z } from "zod";
import { useIsMobile } from "@/hooks/use-mobile";
import DynamicIcon from "@/components/DynamicIcon";
import { UserCheck, Mail, LockKeyhole } from "lucide-react";
import { cn, getBorderClass } from "@/lib/utils";
import { Footer } from "@/components/Footer";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// Validation schemas
const emailSchema = z.string().trim().email("Email inválido").max(255, "Email muito longo");
const passwordSchema = z.string().min(8, "Senha deve ter no mínimo 8 caracteres").max(128, "Senha muito longa");
const nameSchema = z.string().trim().min(1, "Nome é obrigatório").max(100, "Nome muito longo");

type ViewMode = "login" | "signup" | "forgot-password" | "reset-password";

export default function Auth() {
  const { showSuccessToast, showErrorToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<ViewMode>("login");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const isMobile = useIsMobile();

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [nome, setNome] = useState("");
  const [validationErrors, setValidationErrors] = useState<Record<string, boolean>>({});
  const [showDuplicateEmailModal, setShowDuplicateEmailModal] = useState(false);

  // Effect to handle URL parameters (e.g., ?mode=reset-password)
  useEffect(() => {
    const mode = searchParams.get("mode") as ViewMode;
    if (mode && ["login", "signup", "forgot-password", "reset-password"].includes(mode)) {
      setViewMode(mode);
    }
  }, [searchParams]);

  // Remover splash screen quando Auth monta (acesso direto a /auth)
  useEffect(() => {
    const splash = document.getElementById("splash-screen");
    if (splash) {
      splash.style.opacity = "0";
      splash.style.pointerEvents = "none";
      setTimeout(() => splash.remove(), 400);
    }
  }, []);

  // Effect to re-validate confirm password when password changes
  useEffect(() => {
    if (confirmPassword !== "") {
      setValidationErrors(prev => ({ ...prev, confirmPassword: confirmPassword !== password }));
    }
  }, [password, confirmPassword]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, boolean> = {};
    let hasError = false;

    // Validate input
    const emailValidation = emailSchema.safeParse(email);
    if (!emailValidation.success) {
      newErrors.email = true;
      hasError = true;
      showErrorToast("Erro de Validação", emailValidation.error.errors[0].message);
    } else {
      newErrors.email = false;
    }

    if (!password) {
      newErrors.password = true;
      hasError = true;
      showErrorToast("Campo Obrigatório", "Senha é obrigatória");
    } else {
      newErrors.password = false;
    }

    setValidationErrors(newErrors);
    if (hasError) {
      showErrorToast("Campos Obrigatórios", "Preencha todos os campos obrigatórios.");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailValidation.data,
      password,
    });

    if (error) {
      showErrorToast("Erro ao fazer login", error.message === "Invalid login credentials"
        ? "Email ou senha inválidos"
        : error.message);
    } else if (data.user) {
      showSuccessToast("Sucesso", "Login realizado com sucesso!");
      navigate("/");
    }

    setLoading(false);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, boolean> = {};
    let hasError = false;

    // Validate inputs
    const emailValidation = emailSchema.safeParse(email);
    if (!emailValidation.success) {
      newErrors.email = true;
      hasError = true;
      showErrorToast("Erro de Validação", emailValidation.error.errors[0].message);
    } else {
      newErrors.email = false;
    }

    const nameValidation = nameSchema.safeParse(nome);
    if (!nameValidation.success) {
      newErrors.nome = true;
      hasError = true;
      showErrorToast("Erro de Validação", nameValidation.error.errors[0].message);
    } else {
      newErrors.nome = false;
    }

    const passwordValidation = passwordSchema.safeParse(password);
    if (!passwordValidation.success) {
      newErrors.password = true;
      hasError = true;
      showErrorToast("Erro de Validação", passwordValidation.error.errors[0].message);
    } else {
      newErrors.password = false;
    }

    if (password !== confirmPassword) {
      newErrors.confirmPassword = true;
      hasError = true;
      showErrorToast("Erro de Validação", "As senhas não coincidem");
    } else {
      newErrors.confirmPassword = false;
    }

    setValidationErrors(newErrors);
    if (hasError) {
      showErrorToast("Campos Obrigatórios", "Preencha todos os campos obrigatórios.");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: emailValidation.data,
      password: passwordValidation.data,
      options: {
        data: {
          nome: nameValidation.data,
        },
        emailRedirectTo: `${window.location.origin}/`,
      },
    });

    // 1. Detecção híbrida e segura de e-mail já cadastrado
    const errorCode = (error as any)?.code || (error as any)?.error_code;
    const errorMessage = error?.message?.toLowerCase() || "";

    const isExplicitDuplicateError =
      Boolean(error) && (
        errorCode === "user_already_exists" ||
        errorCode === "email_exists" ||
        errorMessage.includes("user already registered") ||
        errorMessage.includes("email already in use") ||
        errorMessage.includes("already registered")
      );

    const isObfuscatedDuplicateUser =
      !error &&
      Boolean(data?.user) &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0;

    if (isExplicitDuplicateError || isObfuscatedDuplicateUser) {
      setLoading(false);
      setShowDuplicateEmailModal(true);
      return;
    }

    if (error) {
      // Tratar rate limit e erros de rede sem confundi-los com duplicidade
      if (error.status === 429 || errorCode === "over_email_send_rate_limit") {
        showErrorToast(
          "Muitas tentativas",
          "Aguarde alguns minutos antes de tentar se cadastrar novamente."
        );
      } else if (errorMessage.includes("failed to fetch") || !navigator.onLine) {
        showErrorToast(
          "Erro de Conexão",
          "Não foi possível conectar ao servidor. Verifique sua conexão com a internet."
        );
      } else {
        showErrorToast("Erro ao criar conta", error.message);
      }
    } else if (data?.user) {
      // Avaliação detalhada de sucesso real:
      // Se possui sessão ativa (autoconfirm ativado), usuário já entra autenticado
      // Se não possui sessão, mas possui identidades criadas, depende de confirmação por email
      const hasActiveSession = Boolean(data.session);

      if (hasActiveSession) {
        showSuccessToast(
          "Conta criada com sucesso!",
          "Você já está conectado."
        );
        navigate("/");
      } else {
        showSuccessToast(
          "Cadastro realizado!",
          "Verifique seu e-mail para confirmar a conta antes de entrar."
        );
        // Limpar o formulário e alternar para a tela de login
        setEmail("");
        setPassword("");
        setConfirmPassword("");
        setNome("");
        setValidationErrors({});
        setViewMode("login");
      }
    }

    setLoading(false);
  };

  const handleGoToLoginFromDuplicate = () => {
    setShowDuplicateEmailModal(false);
    // Preserva o e-mail informado e limpa apenas os campos de cadastro
    setPassword("");
    setConfirmPassword("");
    setNome("");
    setValidationErrors({});
    setViewMode("login");
  };

  const handleCancelDuplicate = () => {
    setShowDuplicateEmailModal(false);
    // Mantém o usuário na tela de cadastro com todos os campos preservados
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, boolean> = {};
    let hasError = false;

    // Validate email
    const emailValidation = emailSchema.safeParse(email);
    if (!emailValidation.success) {
      newErrors.email = true;
      hasError = true;
      showErrorToast("Erro de Validação", emailValidation.error.errors[0].message);
    } else {
      newErrors.email = false;
    }

    setValidationErrors(newErrors);
    if (hasError) {
      showErrorToast("Campos Obrigatórios", "Preencha todos os campos obrigatórios.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(emailValidation.data, {
      redirectTo: `${window.location.origin}/auth?mode=reset-password`,
    });

    if (error) {
      showErrorToast("Erro ao enviar email", error.message);
    } else {
      showSuccessToast("Sucesso", "Se o email existir, o link foi enviado.");
      setViewMode("login");
    }

    setLoading(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, boolean> = {};
    let hasError = false;

    // Validate password
    const passwordValidation = passwordSchema.safeParse(password);
    if (!passwordValidation.success) {
      newErrors.password = true;
      hasError = true;
      showErrorToast("Erro de Validação", passwordValidation.error.errors[0].message);
    } else {
      newErrors.password = false;
    }

    if (password !== confirmPassword) {
      newErrors.confirmPassword = true;
      hasError = true;
      showErrorToast("Erro de Validação", "As senhas não coincidem");
    } else {
      newErrors.confirmPassword = false;
    }

    setValidationErrors(newErrors);
    if (hasError) {
      showErrorToast("Campos Obrigatórios", "Preencha todos os campos obrigatórios.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password: passwordValidation.data,
    });

    if (error) {
      showErrorToast("Erro ao redefinir senha", error.message);
    } else {
      showSuccessToast("Sucesso", "Senha redefinida com sucesso!");
      navigate("/");
    }

    setLoading(false);
  };

  const formContent = (
    <>
      <div className={cn("mb-4 text-center", isMobile && "-mt-[37px]")}>
        {isMobile ? (
          <div className="relative flex w-fit items-center justify-center mx-auto">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-full"
              style={{
                background: "radial-gradient(circle, rgba(22, 117, 204, 0.14) 0%, rgba(22, 117, 204, 0.04) 52%, transparent 72%)",
              }}
            />
            <img src="/favicon.ico" alt="Controle Financeiro Logo" className="relative z-10 h-16 w-16" />
          </div>
        ) : (
          <img src="/favicon.ico" alt="Controle Financeiro Logo" className="mx-auto h-[56px] w-[56px] mb-1" />
        )}
        <h1 className="text-[26px] font-[900] tracking-[0.5px] mt-1 mb-0 text-[#1675CC]" style={{ fontFamily: "'Inter', sans-serif" }}>
          <span className="auth-brand-title">Minhas Finança</span><span style={{ color: "#22B573", fontWeight: "600", textShadow: "0 0 10px rgba(34, 181, 115, 0.28)" }}>$</span>
        </h1>
        <p className="text-sm text-muted-foreground -mt-1">
          {viewMode === "login" && "Acesse sua conta para continuar"}
          {viewMode === "signup" && "Preencha os dados para criar sua conta"}
          {viewMode === "forgot-password" && "Digite seu email para recuperar o acesso"}
          {viewMode === "reset-password" && "Digite sua nova senha"}
        </p>
      </div>

      {viewMode === "login" && (
        <form onSubmit={handleLogin} className="space-y-3">
          <div>
            <Label htmlFor="email" className="text-[#374151] font-medium mb-1.5 opacity-90">Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#287ED1]" strokeWidth={1.9} aria-hidden="true" />
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  const value = e.target.value;
                  setEmail(value);
                  const validation = emailSchema.safeParse(value);
                  setValidationErrors(prev => ({ ...prev, email: !validation.success }));
                }}
                required
                disabled={loading}
                placeholder="seu@email.com"
                className={cn(isMobile ? "!h-[39px] text-sm" : "h-10", "w-full pl-9 text-gray-800 font-medium transition-all duration-200 rounded-xl input-3d-premium input-white", getBorderClass({ isInvalid: validationErrors.email, isValid: validationErrors.email === false }))}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="password" className="text-[#374151] font-medium mb-1.5 opacity-90">Senha</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#287ED1]" strokeWidth={1.9} aria-hidden="true" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  const value = e.target.value;
                  setPassword(value);
                  const validation = passwordSchema.safeParse(value);
                  setValidationErrors(prev => ({ ...prev, password: !validation.success }));
                }}
                required
                disabled={loading}
                placeholder="Digite a senha..."
                className={cn(isMobile ? "!h-[39px] text-sm" : "h-10", "w-full pl-9 pr-10 text-gray-800 font-medium transition-all duration-200 rounded-xl input-3d-premium input-white", getBorderClass({ isInvalid: validationErrors.password, isValid: validationErrors.password === false }))}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <DynamicIcon name="EyeOff" className="h-[18px] w-[18px]" /> : <DynamicIcon name="Eye" className="h-[18px] w-[18px]" />}
              </button>
            </div>
          </div>
          <Button
            type="submit"
            className="w-full rounded-xl text-[19px] font-bold text-primary-foreground auth-primary-btn focus-visible:ring-2 focus-visible:ring-[#1675CC]/40 active:translate-y-[1px]"
            size="lg"
            disabled={loading}
            style={{ marginTop: "15px" }}
          >
            {loading ? "Entrando..." : "Entrar"}
          </Button>
          <div className="text-right text-sm md:text-[15px] mb-8 sm:mb-1">
            <button
              type="button"
              onClick={() => {
                setViewMode("forgot-password");
                setValidationErrors({});
              }}
              className="text-destructive hover:text-destructive font-semibold"
            >
              Esqueci minha senha
            </button>
          </div>
          <div className="text-center text-sm md:text-[15px] mt-8 sm:mt-0 flex justify-center items-center gap-1" style={{ marginTop: isMobile ? "20px" : "11px" }}>
            <span className="text-muted-foreground font-medium">Não possui uma conta?</span>
            <button
              type="button"
              onClick={() => {
                setViewMode("signup");
                setValidationErrors({});
              }}
              className="text-[#1675CC] hover:underline font-bold"
            >
              Cadastre-se
            </button>
          </div>
        </form>
      )}

      {viewMode === "signup" && (
        <form onSubmit={handleSignup} className="space-y-3">
          <div>
            <Label htmlFor="nome" className="text-[#374151] font-medium mb-1.5 opacity-90">Nome</Label>
            <Input
              id="nome"
              type="text"
              value={nome}
              onChange={(e) => {
                const value = e.target.value;
                setNome(value);
                const validation = nameSchema.safeParse(value);
                setValidationErrors(prev => ({ ...prev, nome: !validation.success }));
              }}
              required
              disabled={loading}
              placeholder="Seu nome completo"
              maxLength={100}
              className={cn(isMobile ? "!h-[39px] text-sm" : "h-10", "w-full text-gray-800 font-medium transition-all duration-200 rounded-xl input-3d-premium input-white", getBorderClass({ isInvalid: validationErrors.nome, isValid: validationErrors.nome === false }))}
            />
          </div>
          <div>
            <Label htmlFor="signup-email" className="text-[#374151] font-medium mb-1.5 opacity-90">Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#287ED1]" strokeWidth={1.9} aria-hidden="true" />
              <Input
                id="signup-email"
                type="email"
                value={email}
                onChange={(e) => {
                  const value = e.target.value;
                  setEmail(value);
                  const validation = emailSchema.safeParse(value);
                  setValidationErrors(prev => ({ ...prev, email: !validation.success }));
                }}
                required
                disabled={loading}
                placeholder="seu@email.com"
                className={cn(isMobile ? "!h-[39px] text-sm" : "h-10", "w-full pl-9 text-gray-800 font-medium transition-all duration-200 rounded-xl input-3d-premium input-white", getBorderClass({ isInvalid: validationErrors.email, isValid: validationErrors.email === false }))}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="signup-password" className="text-[#374151] font-medium mb-1.5 opacity-90">Senha</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#287ED1]" strokeWidth={1.9} aria-hidden="true" />
              <Input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  const value = e.target.value;
                  setPassword(value);
                  const validation = passwordSchema.safeParse(value);
                  setValidationErrors(prev => ({ ...prev, password: !validation.success }));
                }}
                required
                disabled={loading}
                placeholder="Digite a senha..."
                className={cn(isMobile ? "!h-[39px] text-sm" : "h-10", "w-full pl-9 pr-10 text-gray-800 font-medium transition-all duration-200 rounded-xl input-3d-premium input-white", getBorderClass({ isInvalid: validationErrors.password, isValid: validationErrors.password === false }))}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <DynamicIcon name="EyeOff" className="h-[18px] w-[18px]" /> : <DynamicIcon name="Eye" className="h-[18px] w-[18px]" />}
              </button>
            </div>
          </div>
          <div>
            <Label htmlFor="confirm-password" className="text-[#374151] font-medium mb-1.5 opacity-90">Confirmar Senha</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#287ED1]" strokeWidth={1.9} aria-hidden="true" />
              <Input
                id="confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => {
                  const value = e.target.value;
                  setConfirmPassword(value);
                  setValidationErrors(prev => ({ ...prev, confirmPassword: value !== password }));
                }}
                required
                disabled={loading}
                placeholder="Digite a senha novamente..."
                className={cn(isMobile ? "!h-[39px] text-sm" : "h-10", "w-full pl-9 pr-10 text-gray-800 font-medium transition-all duration-200 rounded-xl input-3d-premium input-white", getBorderClass({ isInvalid: validationErrors.confirmPassword, isValid: validationErrors.confirmPassword === false }))}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? <DynamicIcon name="EyeOff" className="h-[18px] w-[18px]" /> : <DynamicIcon name="Eye" className="h-[18px] w-[18px]" />}
              </button>
            </div>
          </div>
          <Button
            type="submit"
            className="w-full rounded-xl text-[19px] font-bold text-primary-foreground auth-primary-btn focus-visible:ring-2 focus-visible:ring-[#1675CC]/40 active:translate-y-[1px]"
            size="lg"
            disabled={loading}
            style={{ marginTop: "15px" }}
          >
            {loading ? "Criando conta..." : "Cadastrar"}
          </Button>
          <div className="text-center text-sm md:text-[15px]">
            <button
              type="button"
              onClick={() => {
                setViewMode("login");
                setValidationErrors({});
              }}
              className="text-[#1675CC] hover:underline block w-full font-bold"
            >
              Já tenho conta
            </button>
          </div>
        </form>
      )}

      {viewMode === "forgot-password" && (
        <form onSubmit={handleForgotPassword} className="space-y-3">
          <div>
            <Label htmlFor="forgot-email" className="text-[#374151] font-medium mb-1.5 opacity-90">Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#287ED1]" strokeWidth={1.9} aria-hidden="true" />
              <Input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => {
                  const value = e.target.value;
                  setEmail(value);
                  const validation = emailSchema.safeParse(value);
                  setValidationErrors(prev => ({ ...prev, email: !validation.success }));
                }}
                required
                disabled={loading}
                placeholder="seu@email.com"
                className={cn(isMobile ? "!h-[39px] text-sm" : "h-10", "w-full pl-9 text-gray-800 font-medium transition-all duration-200 rounded-xl input-3d-premium input-white", getBorderClass({ isInvalid: validationErrors.email, isValid: validationErrors.email === false }))}
              />
            </div>
          </div>
          <Button
            type="submit"
            className="w-full rounded-xl text-[19px] font-bold text-primary-foreground auth-primary-btn focus-visible:ring-2 focus-visible:ring-[#1675CC]/40 active:translate-y-[1px]"
            size="lg"
            disabled={loading}
          >
            {loading ? "Enviando..." : "Enviar link de recuperação"}
          </Button>
          <div className="text-center text-sm md:text-[15px]">
            <button
              type="button"
              onClick={() => {
                setViewMode("login");
                setValidationErrors({});
              }}
              className="text-[#1675CC] hover:underline block w-full font-bold"
            >
              Voltar para login

            </button>
          </div>
        </form>
      )}

      {viewMode === "reset-password" && (
        <form onSubmit={handleResetPassword} className="space-y-3">
          <div>
            <Label htmlFor="new-password" className="text-[#374151] font-medium mb-1.5 opacity-90">Nova Senha</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#287ED1]" strokeWidth={1.9} aria-hidden="true" />
              <Input
                id="new-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  const value = e.target.value;
                  setPassword(value);
                  const validation = passwordSchema.safeParse(value);
                  setValidationErrors(prev => ({ ...prev, password: !validation.success }));
                }}
                required
                disabled={loading}
                placeholder="Digite a senha..."
                className={cn(isMobile ? "!h-[39px] text-sm" : "h-10", "w-full pl-9 pr-10 text-gray-800 font-medium transition-all duration-200 rounded-xl input-3d-premium input-white", getBorderClass({ isInvalid: validationErrors.password, isValid: validationErrors.password === false }))}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <DynamicIcon name="EyeOff" className="h-[18px] w-[18px]" /> : <DynamicIcon name="Eye" className="h-[18px] w-[18px]" />}
              </button>
            </div>
          </div>
          <div>
            <Label htmlFor="new-confirm-password" className="text-[#374151] font-medium mb-1.5 opacity-90">Confirmar Nova Senha</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#287ED1]" strokeWidth={1.9} aria-hidden="true" />
              <Input
                id="new-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => {
                  const value = e.target.value;
                  setConfirmPassword(value);
                  setValidationErrors(prev => ({ ...prev, confirmPassword: value !== password }));
                }}
                required
                disabled={loading}
                placeholder="Digite a senha novamente..."
                className={cn(isMobile ? "!h-[39px] text-sm" : "h-10", "w-full pl-9 pr-10 text-gray-800 font-medium transition-all duration-200 rounded-xl input-3d-premium input-white", getBorderClass({ isInvalid: validationErrors.confirmPassword, isValid: validationErrors.confirmPassword === false }))}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? <DynamicIcon name="EyeOff" className="h-[18px] w-[18px]" /> : <DynamicIcon name="Eye" className="h-[18px] w-[18px]" />}
              </button>
            </div>
          </div>
          <Button
            type="submit"
            className="w-full rounded-xl text-[19px] font-bold text-primary-foreground auth-primary-btn focus-visible:ring-2 focus-visible:ring-[#1675CC]/40 active:translate-y-[1px]"
            size="lg"
            disabled={loading}
          >
            {loading ? "Redefinindo..." : "Redefinir senha"}
          </Button>
          <div className="text-center text-sm md:text-[15px]">
            <button
              type="button"
              onClick={() => {
                setViewMode("login");
                setValidationErrors({});
              }}
              className="text-[#1675CC] hover:underline block w-full font-bold"
            >
              Voltar para login
            </button>
          </div>
        </form>
      )}
    </>
  );

  return (
    <div 
      className={cn(
        "auth-page-container flex flex-col min-h-[100dvh] relative overflow-hidden",
        isMobile ? "justify-center items-center p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]" : "min-h-screen bg-cover bg-center bg-no-repeat items-center justify-center p-4"
      )}
      style={!isMobile ? { backgroundImage: "url('/backgrounds/login_desktop.webp')" } : undefined}
    >
      {!isMobile && (<div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(rgba(18,40,90,0.35), rgba(18,40,90,0.35))" }}></div>)}
      {isMobile && (
        <>
          {/* Ondas translúcidas suaves de fundo (topo-esquerdo e base) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 390 844"
            preserveAspectRatio="none"
            className="pointer-events-none select-none absolute inset-0 w-full h-full z-0"
          >
            <defs>
              <linearGradient id="auth-wave-top" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#A9D2FF" stopOpacity="0.42" />
                <stop offset="60%" stopColor="#CFE6FF" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#EAF4FF" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="auth-wave-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#B8DCFF" stopOpacity="0.34" />
                <stop offset="55%" stopColor="#DCEEFF" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#C3E1FF" stopOpacity="0.32" />
              </linearGradient>
            </defs>
            <path d="M 0,0 L 185,0 C 125,65 82,115 0,142 Z" fill="url(#auth-wave-top)" />
            <path d="M 0,132 C 80,104 128,54 176,0" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" />
            <path d="M 0,748 C 95,708 195,768 305,786 C 345,792 372,786 390,778 L 390,844 L 0,844 Z" fill="url(#auth-wave-bottom)" />
            <path d="M 0,748 C 95,708 195,768 305,786 C 345,792 372,786 390,778" fill="none" stroke="#FFFFFF" strokeOpacity="0.42" strokeWidth="1.2" />
          </svg>
          {/* Marca-d'água discreta de contorno de carteira */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#287ED1"
            strokeWidth="1.15"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none select-none absolute right-2 bottom-9 w-[148px] h-[148px] -rotate-12 z-0 opacity-[0.045]"
          >
            <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
            <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
            <circle cx="17.5" cy="14" r="0.6" />
          </svg>
        </>
      )}
      {isMobile ? (
        <div className="w-full max-w-md p-4 flex flex-col pb-16 relative z-10">
          {formContent}
          <Footer
            isMobile={isMobile}
            className="fixed bottom-0 left-0 right-0 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] bg-transparent z-50 m-0 text-xs"
            user={null}
          />
        </div>
      ) : (
        <Card className="w-full max-w-[400px] px-8 pt-6 pb-2 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.5)] border-t border-l border-white/20 bg-white/95 backdrop-blur-sm rounded-3xl flex flex-col relative z-10 transition-all duration-300">
          <div className="flex-grow">
            {formContent}
          </div>
          <Footer
            isMobile={isMobile}
            forceMobileStyle={true}
            className="mt-1 py-1"
            user={null}
          />
        </Card>
      )}

      {/* Modal de E-mail Já Cadastrado */}
      <AlertDialog open={showDuplicateEmailModal} onOpenChange={setShowDuplicateEmailModal}>
        <AlertDialogContent
          className={cn(
            isMobile
              ? "dialog-mobile w-[99%] max-w-[99%] !px-4 p-4 !pb-4 min-h-[180px] !rounded-[22px] shadow-none border-none"
              : "sm:max-w-[400px] !pb-4 !rounded-[22px] shadow-none border-none"
          )}
          style={{
            background: "linear-gradient(135deg, #ffffff 0%, #f9fafb 100%)",
            backgroundBlendMode: "soft-light",
            backdropFilter: "blur(6px)",
            border: "1px solid rgba(0,0,0,0.06)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -8px 20px rgba(0,0,0,0.02), 0 20px 25px -5px rgba(0, 0, 0, 0.1)"
          }}
        >
          <AlertDialogHeader className="text-center space-y-3">
            <div className="flex justify-center items-center w-full pt-1">
              <div
                className="btn-3d btn-3d-icon p-3 rounded-2xl flex items-center justify-center border-none cursor-default h-12 w-12"
                style={{ "--cor-topo": "#FFFFFF", "--cor-base": "#F1F5F9" } as any}
              >
                <UserCheck className="h-6 w-6 text-[#1675CC] shrink-0" strokeWidth={2.2} />
              </div>
            </div>
            <AlertDialogTitle className="text-center text-xl font-black text-slate-800 m-0 leading-tight">
              Este e-mail já está cadastrado!
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center flex flex-col gap-2.5 text-slate-700 m-0 text-sm leading-relaxed">
              <span>
                Parece que você já possui uma conta no <strong>Minhas Finanças</strong> utilizando este endereço:
              </span>
              <span
                className="w-full text-center font-semibold text-slate-900 bg-slate-100/80 px-2 py-1 rounded-md text-[12px] sm:text-[13px] tracking-tight whitespace-nowrap overflow-hidden text-ellipsis border border-slate-200/60 shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)]"
                title={email}
              >
                {email}
              </span>
              <span>Deseja acessar sua conta agora?</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter
            className={cn(
              "flex flex-col sm:flex-row justify-center gap-2 mt-4",
              isMobile && "flex-row items-center justify-between"
            )}
          >
            <AlertDialogCancel
              onClick={handleCancelDuplicate}
              className={cn(
                "flex-1 rounded-xl btn-3d font-black !text-[#1675CC] border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] text-lg mt-0 h-11",
                isMobile && "h-11 text-lg"
              )}
              style={{ "--cor-topo": "#E4F0FC", "--cor-base": "#CCE2F8" } as any}
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleGoToLoginFromDuplicate}
              className={cn(
                "flex-1 rounded-2xl btn-3d font-black text-white border-none transition-all active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] text-lg h-11",
                isMobile && "h-12 text-lg"
              )}
              style={{ "--cor-topo": "#1675CC", "--cor-base": "#115EA5" } as any}
            >
              Fazer login
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

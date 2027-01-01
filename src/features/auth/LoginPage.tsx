import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { authenticateWithNickname } from "@/lib/edgeFunctions";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { useAuth } from "./AuthContext";
import { validateNickname } from "./nickname";

export function LoginPage() {
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      toast.error(
        "Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env",
      );
      return;
    }

    const trimmedNickname = nickname.trim();
    if (!trimmedNickname) {
      toast.error("Informe seu nickname.");
      return;
    }

    if (mode === "register") {
      const validation = validateNickname(trimmedNickname);
      if (!validation.valid) {
        toast.error(validation.error);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await authenticateWithNickname({
        action: mode,
        nickname: trimmedNickname,
        password,
      });

      const { error: sessionError } = await supabase.auth.setSession(
        res.session,
      );
      if (sessionError) throw sessionError;

      toast.success(
        mode === "login"
          ? "Bem-vindo de volta ao xilas-learning!"
          : `Conta criada! Bem-vindo, @${res.nickname}.`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao autenticar usuário",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <GraduationCap className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">xilas-learning</CardTitle>
          <CardDescription>
            {mode === "login"
              ? "Entre para continuar seus estudos para concursos"
              : "Crie sua conta e acompanhe sua evolução"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!isSupabaseConfigured && (
            <div className="mb-4 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              Variáveis <code>VITE_SUPABASE_URL</code> e{" "}
              <code>VITE_SUPABASE_ANON_KEY</code> ainda não configuradas no{" "}
              <code>.env</code>.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="nickname">Nickname</Label>
              <Input
                id="nickname"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Ex.: danilo"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                required
              />
              {mode === "register" && (
                <p className="text-xs text-muted-foreground">
                  3 a 30 caracteres: letras, números, ponto, underline ou hífen
                  (sem e-mail).
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Senha</Label>
              <PasswordInput
                id="password"
                placeholder="Mínimo 6 caracteres"
                minLength={6}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login" ? "Entrar" : "Criar conta"}
            </Button>
          </form>

          <div className="mt-4 text-center text-sm text-muted-foreground">
            {mode === "login" ? (
              <>
                Ainda não tem conta?{" "}
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="font-medium text-primary hover:underline cursor-pointer"
                >
                  Cadastre-se
                </button>
              </>
            ) : (
              <>
                Já possui conta?{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-medium text-primary hover:underline cursor-pointer"
                >
                  Fazer login
                </button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

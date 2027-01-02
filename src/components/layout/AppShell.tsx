import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  FileSpreadsheet,
  Gamepad2,
  LayoutDashboard,
  NotebookPen,
  RefreshCw,
  Settings,
  Trophy,
  User,
} from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ErrorBoundary } from "@/components/feedback/ErrorBoundary";
import {
  DesktopSidebar,
  type NavItemConfig,
} from "@/components/layout/DesktopSidebar";
import { MobileNavDrawer } from "@/components/layout/MobileNavDrawer";
import { PendingSessionsSync } from "@/components/layout/PendingSessionsSync";
import { isSupabaseConfigured } from "@/data/auth";
import { queryKeys } from "@/data/queryKeys";
import { getDueReviewCount } from "@/data/revisoes";
import { useFocusMode } from "@/features/atividades/shared/FocusModeContext";
import { useAuth } from "@/features/auth/AuthContext";
import { getUserNickname } from "@/features/auth/nickname";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import { RouteTitle } from "@/hooks/usePageTitle";
import { useUserProfile } from "@/hooks/useUserProfile";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "xilas_sidebar_collapsed";
const THEME_STORAGE_KEY = "xilas_theme_dark";

export function AppShell() {
  const { user, signOut } = useAuth();
  const { data: profile } = useUserProfile();
  const userNickname = getUserNickname(user);
  const { focusMode } = useFocusMode();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [signingOut, setSigningOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useLocalStorageState<boolean>(
    SIDEBAR_STORAGE_KEY,
    false,
    {
      serialize: (v) => String(v),
      deserialize: (raw) => raw === "true",
    },
  );
  const [dark, setDark] = useLocalStorageState<boolean>(
    THEME_STORAGE_KEY,
    typeof document !== "undefined"
      ? document.documentElement.classList.contains("dark")
      : false,
    {
      serialize: (v) => String(v),
      deserialize: (raw) => raw === "true",
    },
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const { data: dueReviewCount = 0 } = useQuery({
    queryKey: queryKeys.revisoes.dueCount(user?.id),
    enabled: Boolean(user?.id),
    queryFn: () => getDueReviewCount(user!.id),
    meta: { silent: true },
  });

  const navItems: NavItemConfig[] = useMemo(
    () => [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      {
        to: "/concursos",
        label: "Concursos",
        icon: FileSpreadsheet,
        end: false,
      },
      { to: "/estudo", label: "Estudo", icon: BookOpen, end: false },
      { to: "/atividades", label: "Atividades", icon: Gamepad2, end: false },
      {
        to: "/revisoes",
        label: "Revisões",
        icon: RefreshCw,
        end: false,
        badgeCount: dueReviewCount,
      },
      {
        to: "/caderno-de-erros",
        label: "Caderno de Erros",
        icon: NotebookPen,
        end: false,
      },
      { to: "/ranking", label: "Ranking", icon: Trophy, end: false },
      {
        to: "/configuracoes",
        label: "Configurações",
        icon: Settings,
        end: false,
      },
      { to: "/perfil", label: "Perfil", icon: User, end: false },
    ],
    [dueReviewCount],
  );

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      queryClient.clear();
      setMobileOpen(false);
      toast.success(
        isSupabaseConfigured
          ? "Você saiu da sua conta."
          : "Sessão local encerrada.",
      );
      navigate("/login", { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const nicknameLabel = userNickname ? `@${userNickname}` : "Modo local";
  const displayName = profile?.display_name || userNickname || "Estudante";

  return (
    <div className="flex min-h-screen w-full bg-background">
      <RouteTitle />
      <PendingSessionsSync />

      {!focusMode && (
        <DesktopSidebar
          navItems={navItems}
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((prev) => !prev)}
          dark={dark}
          onToggleTheme={() => setDark((prev) => !prev)}
          displayName={displayName}
          avatarUrl={profile?.avatar_url ?? null}
          userSeed={user?.id ?? displayName}
          nicknameLabel={nicknameLabel}
          signingOut={signingOut}
          onSignOut={handleSignOut}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {!focusMode && (
          <MobileNavDrawer
            open={mobileOpen}
            onOpenChange={setMobileOpen}
            navItems={navItems}
            dark={dark}
            onToggleTheme={() => setDark((prev) => !prev)}
            displayName={displayName}
            avatarUrl={profile?.avatar_url ?? null}
            userSeed={user?.id ?? displayName}
            nicknameLabel={nicknameLabel}
            signingOut={signingOut}
            onSignOut={handleSignOut}
          />
        )}

        <main
          className={cn(
            "flex-1 p-4 md:p-6 lg:p-8 mx-auto w-full",
            focusMode ? "max-w-3xl" : "max-w-7xl",
          )}
        >
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}

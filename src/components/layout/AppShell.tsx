import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  BookOpen,
  FileSpreadsheet,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  Trophy,
  User,
  X,
} from "lucide-react";
import { XilasLogo } from "@/components/layout/XilasLogo";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useAuth } from "@/features/auth/AuthContext";
import { getUserNickname } from "@/features/auth/nickname";
import { isSupabaseConfigured } from "@/lib/supabase";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "xilas_sidebar_collapsed";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/concursos", label: "Concursos", icon: FileSpreadsheet, end: false },
  { to: "/estudo", label: "Estudo", icon: BookOpen, end: false },
  { to: "/atividades", label: "Atividades", icon: Gamepad2, end: false },
  { to: "/ranking", label: "Ranking", icon: Trophy, end: false },
  { to: "/configuracoes", label: "Configurações", icon: Settings, end: false },
  { to: "/perfil", label: "Perfil", icon: User, end: false },
];

export function AppShell() {
  const { user, signOut } = useAuth();
  const userNickname = getUserNickname(user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [dark, setDark] = useState(() =>
    typeof document !== "undefined"
      ? document.documentElement.classList.contains("dark")
      : false,
  );

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  };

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

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage failures
      }
      return next;
    });
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    const mediaQuery =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(min-width: 768px)")
        : null;
    const handleMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileOpen(false);
    };
    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", handleMediaChange);
      } else if (typeof mediaQuery.addListener === "function") {
        mediaQuery.addListener(handleMediaChange);
      }
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === "function") {
          mediaQuery.removeEventListener("change", handleMediaChange);
        } else if (typeof mediaQuery.removeListener === "function") {
          mediaQuery.removeListener(handleMediaChange);
        }
      }
    };
  }, [mobileOpen]);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar Desktop — altura fixa h-screen + modo recolhido com tooltip */}
      <aside
        className={cn(
          "hidden sticky top-0 h-screen shrink-0 border-r bg-card transition-[width] duration-200 md:flex md:flex-col z-30",
          collapsed ? "w-[68px]" : "w-64",
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b",
            collapsed ? "justify-center px-2" : "justify-between px-4",
          )}
        >
          <XilasLogo compact={collapsed} />
          {!collapsed && (
            <Tooltip content="Recolher menu" side="right">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground"
                onClick={toggleCollapsed}
                aria-label="Recolher menu"
              >
                <PanelLeftClose className="h-4 w-4" />
              </Button>
            </Tooltip>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center border-b py-2">
            <Tooltip content="Expandir menu" side="right">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground"
                onClick={toggleCollapsed}
                aria-label="Expandir menu"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </Button>
            </Tooltip>
          </div>
        )}

        <nav
          className={cn(
            "flex-1 space-y-1 p-2.5",
            collapsed ? "overflow-visible" : "overflow-y-auto",
          )}
        >
          {navItems.map((item) => (
            <Tooltip
              key={item.to}
              content={item.label}
              side="right"
              disabled={!collapsed}
              className="w-full"
            >
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex w-full items-center rounded-lg py-2 text-sm font-medium transition-colors",
                    collapsed ? "justify-center px-0" : "gap-3 px-3",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )
                }
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            </Tooltip>
          ))}
        </nav>

        <div className="shrink-0 border-t p-2.5 space-y-2">
          {!collapsed && (
            <div className="truncate px-2.5 text-xs text-muted-foreground">
              {userNickname ? `@${userNickname}` : "Modo local"}
            </div>
          )}
          <div
            className={cn(
              "flex items-center gap-2",
              collapsed ? "flex-col" : "flex-row",
            )}
          >
            <Tooltip
              content={dark ? "Tema Claro" : "Tema Escuro"}
              side="right"
              disabled={!collapsed}
              className={collapsed ? "" : "flex-1"}
            >
              <Button
                variant="outline"
                size={collapsed ? "icon" : "sm"}
                className={collapsed ? "h-9 w-9" : "w-full"}
                onClick={toggleTheme}
                aria-label={dark ? "Tema Claro" : "Tema Escuro"}
              >
                {dark ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
                {!collapsed && (dark ? "Claro" : "Escuro")}
              </Button>
            </Tooltip>

            <Tooltip content="Sair" side="right">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Sair"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </Tooltip>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card px-4 md:hidden">
          <XilasLogo />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-main-menu"
            aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
        </header>

        {mobileOpen && (
          <div
            id="mobile-main-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu principal"
            className="fixed inset-0 z-50 flex h-dvh w-full flex-col bg-card md:hidden"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
              <XilasLogo />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <nav className="flex-1 space-y-1.5 overflow-y-auto p-4">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded-lg px-3.5 py-3 text-base font-medium transition-colors",
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                    )
                  }
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="shrink-0 space-y-3 border-t p-4">
              <div className="truncate px-1 text-xs text-muted-foreground">
                {userNickname ? `@${userNickname}` : "Modo local"}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 flex-1"
                  onClick={toggleTheme}
                  aria-label={dark ? "Tema Claro" : "Tema Escuro"}
                >
                  {dark ? (
                    <Sun className="h-4 w-4" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                  {dark ? "Claro" : "Escuro"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-10"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  aria-label="Sair"
                >
                  <LogOut className="h-4 w-4" />
                  Sair
                </Button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 md:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

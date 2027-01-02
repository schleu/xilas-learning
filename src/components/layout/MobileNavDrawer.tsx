import { LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { NavLink } from "react-router-dom";
import type { NavItemConfig } from "@/components/layout/DesktopSidebar";
import { XilasLogo } from "@/components/layout/XilasLogo";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMobileDrawerState } from "@/hooks/useMobileDrawerState";
import { cn } from "@/lib/utils";

interface MobileNavDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  navItems: NavItemConfig[];
  dark: boolean;
  onToggleTheme: () => void;
  displayName: string;
  avatarUrl: string | null;
  userSeed: string;
  nicknameLabel: string;
  signingOut: boolean;
  onSignOut: () => void;
}

export function MobileNavDrawer({
  open,
  onOpenChange,
  navItems,
  dark,
  onToggleTheme,
  displayName,
  avatarUrl,
  userSeed,
  nicknameLabel,
  signingOut,
  onSignOut,
}: MobileNavDrawerProps) {
  useMobileDrawerState(open, () => onOpenChange(false), 768);

  return (
    <>
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card px-4 md:hidden">
        <XilasLogo />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onOpenChange(!open)}
          aria-expanded={open}
          aria-controls="mobile-main-menu"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </header>

      {open && (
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
              onClick={() => onOpenChange(false)}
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
                onClick={() => onOpenChange(false)}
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
                <span className="flex-1">{item.label}</span>
                {Boolean(item.badgeCount && item.badgeCount > 0) && (
                  <Badge variant="secondary">{item.badgeCount}</Badge>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="shrink-0 space-y-3 border-t p-4">
            <div className="flex items-center gap-2.5 px-1">
              <Avatar
                src={avatarUrl}
                name={displayName}
                seed={userSeed}
                size="sm"
              />
              <span className="truncate text-xs text-muted-foreground">
                {nicknameLabel}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 flex-1"
                onClick={onToggleTheme}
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
                onClick={onSignOut}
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
    </>
  );
}

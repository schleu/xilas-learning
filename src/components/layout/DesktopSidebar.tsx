import { NavLink } from "react-router-dom";
import {
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
} from "lucide-react";
import { XilasLogo } from "@/components/layout/XilasLogo";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export interface NavItemConfig {
  to: string;
  label: string;
  icon: LucideIcon;
  end: boolean;
  badgeCount?: number;
}

interface DesktopSidebarProps {
  navItems: NavItemConfig[];
  collapsed: boolean;
  onToggleCollapsed: () => void;
  dark: boolean;
  onToggleTheme: () => void;
  displayName: string;
  avatarUrl: string | null;
  userSeed: string;
  nicknameLabel: string;
  signingOut: boolean;
  onSignOut: () => void;
}

export function DesktopSidebar({
  navItems,
  collapsed,
  onToggleCollapsed,
  dark,
  onToggleTheme,
  displayName,
  avatarUrl,
  userSeed,
  nicknameLabel,
  signingOut,
  onSignOut,
}: DesktopSidebarProps) {
  return (
    <aside
      className={cn(
        "hidden md:flex sticky top-0 h-screen shrink-0 flex-col border-r bg-card transition-[width] duration-200",
        collapsed ? "w-16" : "w-64",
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
              className="h-8 w-8"
              onClick={onToggleCollapsed}
              aria-label="Recolher menu"
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          </Tooltip>
        )}
      </div>

      {collapsed && (
        <div className="flex shrink-0 justify-center border-b py-2">
          <Tooltip content="Expandir menu" side="right">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={onToggleCollapsed}
              aria-label="Expandir menu"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </Button>
          </Tooltip>
        </div>
      )}

      <nav className="flex-1 space-y-1 overflow-y-auto p-2.5">
        {navItems.map((item) => {
          const link = (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              aria-label={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  "relative flex items-center rounded-lg text-sm font-medium transition-colors",
                  collapsed
                    ? "h-10 w-10 mx-auto justify-center"
                    : "gap-3 px-3 py-2.5",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && (
                <span className="flex-1 truncate">{item.label}</span>
              )}
              {!collapsed && Boolean(item.badgeCount && item.badgeCount > 0) && (
                <Badge
                  variant="secondary"
                  className="h-5 min-w-5 justify-center px-1.5 text-[10px]"
                >
                  {item.badgeCount}
                </Badge>
              )}
              {collapsed && Boolean(item.badgeCount && item.badgeCount > 0) && (
                <span
                  aria-hidden="true"
                  className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-500"
                />
              )}
            </NavLink>
          );

          return collapsed ? (
            <Tooltip
              key={item.to}
              content={
                item.badgeCount && item.badgeCount > 0
                  ? `${item.label} (${item.badgeCount})`
                  : item.label
              }
              side="right"
            >
              {link}
            </Tooltip>
          ) : (
            link
          );
        })}
      </nav>

      <div className="shrink-0 space-y-2 border-t p-2.5">
        {!collapsed && (
          <div className="flex items-center gap-2.5 px-2 py-1">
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
        )}
        <div
          className={cn(
            "flex items-center gap-1",
            collapsed ? "flex-col" : "justify-between",
          )}
        >
          <Tooltip
            content={dark ? "Tema Claro" : "Tema Escuro"}
            side="right"
          >
            <Button
              type="button"
              variant="ghost"
              size={collapsed ? "icon" : "sm"}
              className={collapsed ? "h-9 w-9" : "flex-1 justify-start"}
              onClick={onToggleTheme}
              aria-label={dark ? "Tema Claro" : "Tema Escuro"}
            >
              {dark ? (
                <Sun className="h-4 w-4 shrink-0" />
              ) : (
                <Moon className="h-4 w-4 shrink-0" />
              )}
              {!collapsed && (
                <span className="ml-2 truncate">
                  {dark ? "Claro" : "Escuro"}
                </span>
              )}
            </Button>
          </Tooltip>

          <Tooltip content="Sair" side="right">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={onSignOut}
              disabled={signingOut}
              aria-label="Sair"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </Tooltip>
        </div>
      </div>
    </aside>
  );
}

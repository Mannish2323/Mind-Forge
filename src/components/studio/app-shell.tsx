"use client";
import { createContext, useContext, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  CircleUserRound,
  RefreshCw,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { Brand, Pill } from "./ui";
const nav = [
  { href: "/dashboard", label: "Today", jp: "今日", icon: CalendarDays },
  { href: "/learn", label: "Learn", jp: "学ぶ", icon: BookOpen },
  { href: "/review", label: "Review", jp: "復習", icon: RefreshCw },
  { href: "/profile", label: "Profile", jp: "自分", icon: CircleUserRound },
  { href: "/pricing", label: "Membership", jp: "プラン", icon: Sparkles },
];
export type WorkspaceUser = {
  id: string;
  displayName: string;
  email: string | null;
  emailVerified: boolean;
};
const WorkspaceContext = createContext<WorkspaceUser | null>(null);
export function useWorkspaceUser() {
  return useContext(WorkspaceContext);
}
function elActive(path: string, href: string) {
  return path === href || path.startsWith(href + "/");
}
function NavLinks({ items, path }: { items: typeof nav; path: string }) {
  return items.map(({ href, label, jp, icon: Icon }) => (
    <Link
      key={href}
      href={href}
      aria-current={elActive(path, href) ? "page" : undefined}
      className={`mf-nav-item ${elActive(path, href) ? "active" : ""}`}
    >
      <Icon size={20} strokeWidth={1.9} aria-hidden />
      <span>{label}</span>
      <span className="nav-jp jp" lang="ja">
        {jp}
      </span>
    </Link>
  ));
}
export function AppShell({
  children,
  user,
}: {
  children: ReactNode;
  user: WorkspaceUser;
}) {
  const path = usePathname(),
    current = nav.find((n) => elActive(path, n.href)),
    initial = user.displayName.trim().charAt(0).toUpperCase() || "M";
  return (
    <WorkspaceContext.Provider value={user}>
      <div className="mf-shell">
        <aside className="mf-sidebar">
          <Brand href="/dashboard" />
          <nav aria-label="Main navigation">
            <p className="mf-sidebar-label">My notebook</p>
            <div className="mf-nav-list">
              <NavLinks items={nav.slice(0, 3)} path={path} />
            </div>
            <p className="mf-sidebar-label mt-7">Account</p>
            <div className="mf-nav-list">
              <NavLinks items={nav.slice(3)} path={path} />
            </div>
          </nav>
          <div className="mf-sidebar-bottom">
            <div className="mf-sidebar-note">
              <strong lang="ja" className="jp">
                一日一歩 · One step a day
              </strong>
              <p>
                Practice a little every day. Small steps become real progress.
              </p>
            </div>
            <small className="text-[var(--muted)] text-[10px] px-2">
              YAMPLE LABS · MIND-FORGE
            </small>
          </div>
        </aside>
        <div className="min-w-0">
          <header className="mf-topbar">
            <Brand href="/dashboard" />
            <div className="mf-breadcrumb">
              <span>My notebook</span>
              <ChevronRight size={13} aria-hidden />
              <span>{current?.label ?? "MindForge"}</span>
            </div>
            <div className="mf-top-actions">
              <Link href="/pricing" aria-label="Membership">
                <Pill tone="rose">✦ Plans</Pill>
              </Link>
              <Link
                className="mf-account"
                href="/profile"
                aria-label="Your profile"
              >
                <span className="mf-account-circle" aria-hidden>
                  {initial}
                </span>
                <span>{user.displayName}</span>
              </Link>
            </div>
          </header>
          <main className="mf-content" id="main-content">
            {children}
          </main>
        </div>
        <nav className="mf-mobile-nav" aria-label="Mobile navigation">
          <NavLinks items={nav.slice(0, 4)} path={path} />
        </nav>
      </div>
    </WorkspaceContext.Provider>
  );
}

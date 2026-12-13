import {
  BarChart3,
  Bell,
  BookOpen,
  FileText,
  FolderKanban,
  GraduationCap,
  House,
  KeyRound,
  LayoutGrid,
  BookOpenText,
  LifeBuoy,
  MessagesSquare,
  Package,
  Settings,
  User,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/roles";

export type NavItem = {
  /** Translation key in the `nav` namespace. */
  key: string;
  href: string;
  icon: LucideIcon;
  /** Fill the icon when active (solid look from board tabs). Stroke-only icons stay outlined. */
  fillWhenActive?: boolean;
};

/**
 * Five role-dependent primary destinations, used by the mobile bottom tab bar and the
 * desktop sidebar alike (Master-Prompt §6; student tabs per approved design decision).
 */
export const PRIMARY_NAV: Record<Role, NavItem[]> = {
  student: [
    { key: "today", href: "/today", icon: House, fillWhenActive: true },
    { key: "programs", href: "/programs", icon: BookOpen, fillWhenActive: true },
    { key: "library", href: "/library", icon: BookOpenText },
    { key: "progress", href: "/progress", icon: BarChart3 },
    { key: "profile", href: "/profile", icon: User, fillWhenActive: true },
  ],
  private: [
    { key: "today", href: "/today", icon: House, fillWhenActive: true },
    { key: "programs", href: "/programs", icon: BookOpen, fillWhenActive: true },
    { key: "library", href: "/library", icon: BookOpenText },
    { key: "progress", href: "/progress", icon: BarChart3 },
    { key: "profile", href: "/profile", icon: User, fillWhenActive: true },
  ],
  teacher: [
    { key: "overview", href: "/teach", icon: LayoutGrid },
    { key: "classes", href: "/teach/classes", icon: Users },
    { key: "students", href: "/teach/students", icon: GraduationCap },
    { key: "products", href: "/teach/products", icon: Package },
    { key: "profile", href: "/profile", icon: User, fillWhenActive: true },
  ],
  parent: [
    { key: "home", href: "/family", icon: House, fillWhenActive: true },
    { key: "progress", href: "/family/progress", icon: BarChart3 },
    { key: "programs", href: "/family/programs", icon: BookOpen, fillWhenActive: true },
    { key: "children", href: "/family/children", icon: Users },
    { key: "profile", href: "/profile", icon: User, fillWhenActive: true },
  ],
  admin: [
    { key: "overview", href: "/admin", icon: LayoutGrid },
    { key: "content", href: "/admin/content", icon: FileText },
    { key: "users", href: "/admin/users", icon: Users },
    { key: "licenses", href: "/admin/licenses", icon: KeyRound },
    { key: "profile", href: "/profile", icon: User, fillWhenActive: true },
  ],
};

/** Extra desktop sidebar destinations (Master-Prompt §6 Desktop). */
export const SECONDARY_NAV: NavItem[] = [
  { key: "community", href: "/community", icon: UsersRound },
  { key: "messages", href: "/messages", icon: MessagesSquare },
  { key: "projects", href: "/projects", icon: FolderKanban },
  { key: "notifications", href: "/notifications", icon: Bell },
  { key: "settings", href: "/settings", icon: Settings },
  { key: "help", href: "/help", icon: LifeBuoy },
];

/** Root path of a role's area – the target of the logo link. */
export function homeHref(role: Role) {
  return PRIMARY_NAV[role][0]!.href;
}

/**
 * Whether a nav item is active for the given locale-less pathname.
 * Root items (e.g. /teach) only match exactly, so /teach/classes doesn't highlight „Übersicht“.
 */
export function isActive(item: NavItem, pathname: string, items: NavItem[]) {
  const isRootOfOthers = items.some((o) => o !== item && o.href.startsWith(item.href + "/"));
  if (isRootOfOthers) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  Building2,
  ClipboardCheck,
  FileSearch,
  FolderOpen,
  Gauge,
  Library,
  Settings,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: Gauge },
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/case-files", label: "Case Files", icon: FolderOpen },
  { href: "/evidence", label: "Evidence Library", icon: Library },
  { href: "/calibration", label: "Calibration Lab", icon: BrainCircuit },
  { href: "/decisions", label: "Decision Verification", icon: ClipboardCheck },
  { href: "/assessments", label: "Assessments", icon: FileSearch },
  { href: "/training", label: "Training Games", icon: ShieldCheck },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/organization", label: "Organization", icon: Building2 },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppSidebar() {
  const pathname = usePathname();
  return (
    <Sidebar>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="gap-1.5">
            <BrainCircuit className="size-4 text-primary" aria-hidden />
            HUMANGUARD AI
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {ITEMS.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild isActive={pathname === item.href || pathname.startsWith(item.href + "/")}>
                    <Link href={item.href}>
                      <item.icon aria-hidden />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

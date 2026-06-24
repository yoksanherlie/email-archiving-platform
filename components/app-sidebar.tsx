"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import useSWR from "swr"
import {
  LayoutDashboard,
  Search,
  Flag,
  Inbox,
  FolderOpen,
  ScrollText,
  ShieldCheck,
  Archive,
  Lock,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { fetcher, initials } from "@/lib/ui"
import { CURRENT_OFFICER_NAME, CURRENT_OFFICER, ORG_NAME } from "@/lib/constants"

const NAV = [
  { title: "Dashboard", href: "/", icon: LayoutDashboard, key: null },
  { title: "Search Archive", href: "/search", icon: Search, key: null },
  { title: "Review Queue", href: "/review", icon: Inbox, key: "unreviewed" },
  { title: "Flags", href: "/flags", icon: Flag, key: "openFlags" },
  { title: "Cases", href: "/cases", icon: FolderOpen, key: "openCases" },
  { title: "Legal Holds", href: "/legal-holds", icon: Lock, key: null },
  { title: "Retention", href: "/retention", icon: Archive, key: null },
  { title: "Audit Log", href: "/audit", icon: ScrollText, key: null },
] as const

export function AppSidebar() {
  const pathname = usePathname()
  const { data } = useSWR<{ unreviewed: number; openFlags: number; openCases: number }>(
    "/api/dashboard",
    fetcher,
    { refreshInterval: 30000 },
  )

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2.5 px-1 py-1.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
            <ShieldCheck className="size-5" />
          </div>
          <div className="flex flex-col group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold leading-tight">Sentinel</span>
            <span className="text-xs text-sidebar-foreground/60 leading-tight">
              Surveillance &amp; Archive
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Oversight</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
                const count = item.key ? data?.[item.key] : undefined
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      isActive={active}
                      tooltip={item.title}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                    {typeof count === "number" && count > 0 && (
                      <SidebarMenuBadge>{count}</SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className="flex items-center gap-2.5 px-1 py-1">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-xs font-medium text-sidebar-accent-foreground">
            {initials(CURRENT_OFFICER_NAME)}
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-medium leading-tight">{CURRENT_OFFICER_NAME}</span>
            <span className="truncate text-xs text-sidebar-foreground/60 leading-tight">
              Compliance Officer · {ORG_NAME}
            </span>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}

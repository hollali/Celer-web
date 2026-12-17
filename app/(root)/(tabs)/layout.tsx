"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, useUser, UserButton } from "@clerk/nextjs";
import {
  Home,
  Clock,
  MessageSquare,
  User,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { fetchAPI } from "@/lib/fetch";


const tabs = [
  { name: "Home", href: "/home", icon: Home },
  { name: "Rides", href: "/rides", icon: Clock },
  { name: "Chat", href: "/chat", icon: MessageSquare },
  { name: "Profile", href: "/profile", icon: User },
];

export default function TabsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { userId } = useAuth();
  const { user } = useUser();
  const [collapsed, setCollapsed] = useState(false);
  const [unreadChats, setUnreadChats] = useState(0);

  useEffect(() => {
    const email = user?.primaryEmailAddress?.emailAddress;
    if (!email) return;

    let cancelled = false;

    const load = async () => {
      try {
        const data = await fetchAPI<{
          data: { user_unread: number }[];
        }>(`/api/messages?user_email=${encodeURIComponent(email)}`);
        if (cancelled) return;

        setUnreadChats(
          data.data.reduce(
            (sum, conversation) => sum + (conversation.user_unread || 0),
            0
          )
        );
      } catch {
        // Chat is optional; ignore failures (e.g. database offline).
      }
    };

    load();
    const interval = setInterval(load, 60000);
    window.addEventListener("focus", load);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", load);
    };
  }, [user, pathname]);

  const renderIcon = (tab: (typeof tabs)[number]) => {
    const Icon = tab.icon;
    return (
      <span className="relative">
        <Icon className="h-5 w-5 shrink-0" />
        {tab.name === "Chat" && unreadChats > 0 && (
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-danger-500 dark:border-general-600" />
        )}
      </span>
    );
  };

  return (
    <div className="flex h-screen overflow-hidden bg-general-500">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[10000] focus:rounded-full focus:bg-primary-500 focus:px-4 focus:py-2 focus:font-JakartaSemiBold focus:text-sm focus:text-white"
      >
        Skip to content
      </a>
      {/* Desktop sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-white dark:bg-general-600 border-r border-general-100 shrink-0 transition-all duration-300 ${
          collapsed ? "w-16" : "w-64"
        }`}
      >
        <div className="p-4 border-b border-general-100 flex items-center justify-between">
          {!collapsed && (
            <Link href="/home" className="flex items-center justify-center">
              <Image
                src="/celer-favicon.png"
                alt="Celer"
                width={36}
                height={36}
                className="rounded shrink-0"
              />
            </Link>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-lg hover:bg-general-500 dark:hover:bg-general-700 text-secondary-500 hover:text-secondary-900 transition-colors"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {tabs.map((tab) => {
            const isActive = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.name}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center justify-center gap-3 rounded-xl px-2 py-3 font-JakartaSemiBold text-sm transition-colors ${
                  collapsed ? "lg:justify-center" : "lg:justify-start"
                } ${
                  isActive
                    ? "bg-primary-100 text-primary-500"
                    : "text-secondary-500 hover:bg-general-500 dark:hover:bg-general-700 hover:text-secondary-900"
                }`}
              >
                {renderIcon(tab)}
                {!collapsed && <span className="truncate">{tab.name}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-general-100">
          {userId && (
            <div className={`flex items-center ${collapsed ? "justify-center" : "gap-3"}`}>
              <UserButton afterSignOutUrl="/sign-in" />
              {!collapsed && (
                <span className="font-Jakarta text-sm text-secondary-900 truncate">
                  Account
                </span>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-general-600 border-t border-general-100 flex items-center justify-around px-2 pt-1.5 safe-bottom">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.name}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-xs font-JakartaSemiBold transition-colors ${
                isActive
                  ? "bg-primary-100 text-primary-500"
                  : "text-secondary-500 hover:text-secondary-900"
              }`}
            >
              {renderIcon(tab)}
              <span>{tab.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Main content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 overflow-y-auto pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0"
      >
        {children}
      </main>
    </div>
  );
}

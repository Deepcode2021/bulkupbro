'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, LayoutDashboard, TrendingUp, User } from 'lucide-react';
import { OnboardingView } from '@/components/onboarding/OnboardingView';
import { BrandMark } from '@/components/ui/BrandMark';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { useBulkLog } from '@/context/BulkLogContext';

const NAV_ITEMS = [
  { href: '/', label: 'Today', icon: LayoutDashboard },
  { href: '/progress', label: 'Progress', icon: TrendingUp },
  { href: '/history', label: 'History', icon: CalendarDays },
  { href: '/profile', label: 'Profile', icon: User },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isHydrated, data } = useBulkLog();

  if (isHydrated && !data.profile.onboardingCompleted) {
    return (
      <>
        <OnboardingView />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#101110] text-[#F5F5F0]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-[#2A2E2A] md:bg-[#181A18] md:px-4 md:py-6">
        <div>
          <Link
            href="/"
            className="mb-8 flex items-center gap-3 rounded-xl px-2.5 py-1.5 transition-colors hover:bg-[#202320]/60"
          >
            <BrandMark className="h-8 w-8" />
            <div>
              <span className="block text-base font-semibold tracking-tight text-[#F5F5F0]">
                BulkLog
              </span>
              <span className="block text-[11px] font-medium text-[#969B94]">
                Simple gain tracker
              </span>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    isActive
                      ? 'flex items-center gap-3 rounded-xl border border-[#B7F36B]/25 bg-[#B7F36B]/10 px-3 py-2.5 text-sm font-semibold text-[#B7F36B] transition-colors'
                      : 'flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-sm font-medium text-[#969B94] transition-colors hover:bg-[#202320] hover:text-[#F5F5F0]'
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="rounded-xl border border-[#2A2E2A] bg-[#202320]/60 px-3.5 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
            Routine
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#F5F5F0]/90">
            Eat → Log → Weigh → Track
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-8 md:px-8 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#2A2E2A] bg-[#181A18]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  isActive
                    ? 'flex flex-col items-center justify-center gap-1 rounded-xl bg-[#B7F36B]/10 py-2 text-[11px] font-semibold text-[#B7F36B]'
                    : 'flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium text-[#969B94] transition-colors hover:text-[#F5F5F0]'
                }
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <ToastContainer />
    </div>
  );
}

import React from 'react';

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div>
        <div className="h-3.5 w-32 animate-pulse rounded bg-[#202320]" />
        <div className="mt-2 h-8 w-56 animate-pulse rounded-lg bg-[#181A18]" />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="h-64 animate-pulse rounded-2xl border border-[#2A2E2A]/60 bg-[#181A18] lg:col-span-7" />
        <div className="h-64 animate-pulse rounded-2xl border border-[#2A2E2A]/60 bg-[#181A18] lg:col-span-5" />
      </div>
    </div>
  );
}

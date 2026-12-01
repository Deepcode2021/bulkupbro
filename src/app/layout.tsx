import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';
import { BulkLogProvider } from '@/context/BulkLogContext';
import { FitnessProvider } from '@/context/FitnessContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'BulkLog — Minimalist Bulking & Weight Gain Tracker',
  description:
    'Eat, log approximate meal calories, weigh in, and track your bulking progress without food-diary friction.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body
        className="min-h-full bg-[#101110] text-[#F5F5F0]"
        suppressHydrationWarning
      >
        <BulkLogProvider>
          <FitnessProvider>
            <AppShell>{children}</AppShell>
          </FitnessProvider>
        </BulkLogProvider>
      </body>
    </html>
  );
}

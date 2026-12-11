import { AntdRegistry } from '@ant-design/nextjs-registry';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/AppShell';
import { Guide } from '@/components/Guide';

export const metadata: Metadata = {
  title: 'tourgen — nümunə',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="az">
      <body style={{ margin: 0 }}>
        <AntdRegistry>
          <AppShell>{children}</AppShell>
        </AntdRegistry>
        {/* Bir sətir: bələdçi. Default olaraq yalnız development-də görünür. */}
        <Guide />
      </body>
    </html>
  );
}

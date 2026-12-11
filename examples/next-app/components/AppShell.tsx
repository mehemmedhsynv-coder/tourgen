'use client';

import { Layout, Menu } from 'antd';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const { Sider, Content, Header } = Layout;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const selected = pathname.startsWith('/auctions') ? 'auctions' : 'home';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider width={220} theme="light" style={{ borderRight: '1px solid #f0f0f0' }}>
        <div style={{ padding: 16, fontWeight: 600 }}>Hərrac portalı</div>
        <Menu
          mode="inline"
          selectedKeys={[selected]}
          items={[
            {
              key: 'home',
              label: (
                <Link href="/" data-tour="nav-home">
                  Ana səhifə
                </Link>
              ),
            },
            {
              key: 'auctions',
              label: (
                <Link href="/auctions" data-tour="nav-auctions">
                  Hərraclar
                </Link>
              ),
            },
          ]}
        />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', borderBottom: '1px solid #f0f0f0', paddingInline: 24 }}>
          tourgen nümunə tətbiqi
        </Header>
        <Content style={{ padding: 24 }}>{children}</Content>
      </Layout>
    </Layout>
  );
}

import { createRootRoute, Link, Outlet, useRouterState } from '@tanstack/react-router';
import { Button, Layout, Menu, Result } from 'antd';
import { useAppStore } from '../stores/useAppStore';

const menuItems = [
  { key: '/users', label: <Link to='/users'>사용자 관리</Link> },
  { key: '/notices', label: <Link to='/notices'>공지사항</Link> },
];

function RootLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { siderCollapsed, user, toggleSider } = useAppStore();

  return (
    <Layout className='h-full'>
      <Layout.Sider
        theme='light'
        breakpoint='md'
        collapsedWidth={0}
        trigger={null}
        collapsed={siderCollapsed}
        onBreakpoint={(narrow) => useAppStore.setState({ siderCollapsed: narrow })}
      >
        <Menu mode='inline' selectedKeys={[pathname]} items={menuItems} />
      </Layout.Sider>
      <Layout>
        <header className='flex items-center justify-between border-b border-gray-200 bg-white px-4 py-2'>
          <Button type='text' aria-label='메뉴' onClick={toggleSider}>
            ☰
          </Button>
          <span>{user.name}</span>
        </header>
        <Layout.Content className='flex min-h-0 flex-col overflow-auto p-4'>
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
}

export const Route = createRootRoute({
  component: RootLayout,
  errorComponent: ({ error }) => (
    <Result status='error' title='화면을 표시할 수 없습니다.' subTitle={error instanceof Error ? error.message : undefined} />
  ),
});

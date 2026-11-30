'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Content,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderMenuButton,
  HeaderMenuItem,
  HeaderName,
  HeaderNavigation,
  SideNav,
  SideNavDivider,
  SideNavItems,
  SideNavLink,
  SideNavMenu,
  SideNavMenuItem,
  SkipToContent,
} from '@carbon/react';
import {
  Asleep,
  Home,
  Login,
  Logout,
  Settings,
  SidePanelClose,
  SidePanelOpen,
  Sun,
  UserAvatar,
} from '@carbon/icons-react';
import { signOut, useSession } from '@/lib/auth-client';
import { MODULES } from '@/lib/modules';
import { useAppTheme } from './ThemeProvider';

interface AppShellProps {
  children: React.ReactNode;
}

const DESKTOP_QUERY = '(min-width: 1056px)';

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const update = () => setIsDesktop(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return isDesktop;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useAppTheme();
  const { data: session } = useSession();
  const isDesktop = useIsDesktop();

  const [isNavPinned, setIsNavPinned] = useState(true);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [pathname]);

  const closeMobileNav = () => {
    setIsMobileNavOpen(false);
  };

  const isModuleActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const handleSignOut = async () => {
    await signOut();
    router.push('/sign-in');
    router.refresh();
  };

  return (
    <div className="cobbl-shell">
      <Header aria-label="CobblERP Navigation" className="cobbl-header">
        <SkipToContent href="#main-content" />
        <HeaderMenuButton
          aria-label={isMobileNavOpen ? 'Close navigation' : 'Open navigation'}
          onClick={() => setIsMobileNavOpen((open) => !open)}
          isActive={isMobileNavOpen}
        />
        <HeaderName as={Link} href="/" prefix="CobblERP">
          [Footwear Manufacturing]
        </HeaderName>

        <HeaderNavigation aria-label="Primary navigation">
          <HeaderMenuItem as={Link} href="/" isCurrentPage={pathname === '/'}>
            Home
          </HeaderMenuItem>
          <HeaderMenuItem
            as={Link}
            href="/production"
            isCurrentPage={pathname.startsWith('/production')}
          >
            Production
          </HeaderMenuItem>
        </HeaderNavigation>

        <HeaderGlobalBar>
          {session?.user ? (
            <div className="cobbl-user-chip" aria-label="Signed in operator">
              {session.user.name || session.user.email}
            </div>
          ) : null}

          <HeaderGlobalAction
            aria-label={
              isNavPinned ? 'Collapse navigation' : 'Expand navigation'
            }
            tooltipAlignment="end"
            className="cobbl-nav-toggle"
            onClick={() => setIsNavPinned((pinned) => !pinned)}
          >
            {isNavPinned ? (
              <SidePanelClose size={20} />
            ) : (
              <SidePanelOpen size={20} />
            )}
          </HeaderGlobalAction>

          <HeaderGlobalAction
            aria-label={
              theme === 'g100'
                ? 'Switch to White Light Theme'
                : 'Switch to Gray 100 Dark Theme'
            }
            tooltipAlignment="end"
            onClick={toggleTheme}
          >
            {theme === 'g100' ? <Sun size={20} /> : <Asleep size={20} />}
          </HeaderGlobalAction>

          {session?.user ? (
            <>
              <HeaderGlobalAction
                aria-label="Profile & Settings"
                tooltipAlignment="end"
                isActive={pathname === '/settings' || pathname === '/profile'}
                onClick={() => router.push('/settings')}
              >
                <Settings size={20} />
              </HeaderGlobalAction>
              <HeaderGlobalAction
                aria-label="Account Profile"
                tooltipAlignment="end"
                onClick={() => router.push('/settings?tab=profile')}
              >
                <UserAvatar size={20} />
              </HeaderGlobalAction>
              <HeaderGlobalAction
                aria-label="Sign out"
                tooltipAlignment="end"
                onClick={handleSignOut}
              >
                <Logout size={20} />
              </HeaderGlobalAction>
            </>
          ) : (
            <HeaderGlobalAction
              aria-label="Sign in"
              tooltipAlignment="end"
              isActive={pathname === '/sign-in'}
              onClick={() => router.push('/sign-in')}
            >
              <Login size={20} />
            </HeaderGlobalAction>
          )}
        </HeaderGlobalBar>
      </Header>

      <SideNav
        aria-label="CobblERP modules"
        className="cobbl-side-nav"
        isPersistent
        isRail={isDesktop && !isNavPinned}
        expanded={isDesktop ? isNavPinned : isMobileNavOpen}
        onOverlayClick={closeMobileNav}
      >
        <SideNavItems>
          <SideNavLink
            as={Link}
            href="/"
            renderIcon={Home}
            isActive={pathname === '/'}
            onClick={closeMobileNav}
          >
            Home
          </SideNavLink>

          {MODULES.map((module) => {
            const Icon = module.icon;
            const active = isModuleActive(module.href);
            return (
              <SideNavMenu
                key={`${module.slug}-${active ? 'active' : 'idle'}`}
                title={module.title}
                renderIcon={Icon}
                isActive={active}
                defaultExpanded={active}
              >
                {module.navItems.map((item) => (
                  <SideNavMenuItem
                    key={item.href}
                    as={Link}
                    href={item.href}
                    isActive={pathname === item.href}
                    onClick={closeMobileNav}
                  >
                    {item.label}
                  </SideNavMenuItem>
                ))}
              </SideNavMenu>
            );
          })}

          <SideNavDivider />

          <SideNavLink
            as={Link}
            href="/settings"
            renderIcon={Settings}
            isActive={pathname.startsWith('/settings')}
            onClick={closeMobileNav}
          >
            Settings
          </SideNavLink>
        </SideNavItems>
      </SideNav>

      <Content
        id="main-content"
        className="cobbl-content cobbl-content--shell"
        tabIndex={-1}
      >
        <div>{children}</div>
      </Content>
    </div>
  );
}

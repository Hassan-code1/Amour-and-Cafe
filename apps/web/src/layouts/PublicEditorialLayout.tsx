import type { ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { usePublicSettings } from '../app/public-settings-store';
import { SiteFooter } from '../components/layout/SiteFooter';
import { SiteHeader } from '../components/layout/SiteHeader';
import { SeoHead } from '../components/seo/SeoHead';
import { StatusBanner } from '../components/ui/StatusBanner';

export function PublicEditorialLayout({
  children,
}: {
  children?: ReactNode;
}) {
  const { status, error, retry, hasLiveSettings } = usePublicSettings();

  return (
    <div className="flex min-h-screen flex-col bg-parchment text-charcoal-olive">
      <SeoHead />
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <SiteHeader />

      {!hasLiveSettings && (
        <StatusBanner status={status} error={error} onRetry={retry} />
      )}

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children ?? <Outlet />}
      </main>

      <SiteFooter />
    </div>
  );
}

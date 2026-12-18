'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { CatalogSelection } from '../lib/catalog-path';
import { catalogHref } from '../lib/catalog-path';
import { forgetCatalog } from '../lib/catalog-session';
export function CatalogLink({
  selection = {},
  children,
  onSelect,
}: {
  selection?: CatalogSelection;
  children: ReactNode;
  onSelect?: () => void;
}) {
  return (
    <Link
      href={catalogHref(selection)}
      onNavigate={() => {
        forgetCatalog();
        onSelect?.();
      }}
    >
      {children}
    </Link>
  );
}

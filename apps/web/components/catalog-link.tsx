'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { CatalogSelection } from '../lib/catalog-path';
import { selectCatalog } from '../lib/catalog-session';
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
      href="/productos"
      onNavigate={() => {
        selectCatalog(selection);
        onSelect?.();
      }}
    >
      {children}
    </Link>
  );
}

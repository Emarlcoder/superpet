import { notFound, redirect } from 'next/navigation';

import { catalogHref, readCatalogPath } from '../../../../../lib/catalog-path';
export default async function Page({
  params,
}: {
  params: Promise<{ segments: string[] }>;
}) {
  const { segments } = await params;
  const initial = readCatalogPath(segments);
  if (!initial) notFound();
  redirect(catalogHref(initial));
}

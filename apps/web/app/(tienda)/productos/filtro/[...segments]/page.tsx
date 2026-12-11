import { notFound } from 'next/navigation';
import { Catalog } from '../../../../../components/catalog';
import { readCatalogPath } from '../../../../../lib/catalog-path';
export default async function Page({
  params,
}: {
  params: Promise<{ segments: string[] }>;
}) {
  const { segments } = await params;
  const initial = readCatalogPath(segments);
  if (!initial) notFound();
  return <Catalog key={JSON.stringify(segments)} initial={initial} />;
}

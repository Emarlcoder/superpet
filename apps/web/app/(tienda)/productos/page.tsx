import { Catalog } from '../../../components/catalog';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  if (Object.keys(query).length) {
    const first = (key: string) =>
      Array.isArray(query[key]) ? query[key][0] : query[key];
    return (
      <Catalog
        initial={{
          species: first('species'),
          category: first('category'),
          brand: first('brand'),
          q: first('q'),
        }}
      />
    );
  }
  return <Catalog />;
}

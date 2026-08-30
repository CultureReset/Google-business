import { redirect } from 'next/navigation';

/** Category browse is search with a category filter; keep one implementation. */
export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/search?category=${encodeURIComponent(slug)}`);
}

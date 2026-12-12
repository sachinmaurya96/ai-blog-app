/**
 * Next.js 16 `output: 'export'` throws when generateStaticParams returns an
 * empty array (verified in next/dist/build/index.js). A collection can
 * legitimately be empty (e.g. before the first post is published), so routes
 * emit one sentinel param that renders notFound(); scripts/build-web.ts
 * deletes the sentinel paths from `out/` and validate-output asserts it.
 */
export const EMPTY_PARAM = '__none__';

export function paramsOrSentinel<K extends string>(key: K, values: string[]): Record<K, string>[] {
  const list = values.length > 0 ? values : [EMPTY_PARAM];
  return list.map((v) => ({ [key]: v }) as Record<K, string>);
}

export function parseChapterIds(value?: string | null): string[] {
  if (!value) return [];
  const list = value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  return Array.from(new Set(list));
}

export function parseChapterIdsFromSearchParams(searchParams: URLSearchParams): string[] {
  const combined = [
    ...(searchParams.get("chapters")?.split(",") || []),
    ...(searchParams.get("chapter")?.split(",") || []),
  ]
    .map((v) => v.trim())
    .filter(Boolean);
  return Array.from(new Set(combined));
}

export function serializeChapterIds(chapterIds: string[]): string | null {
  const clean = Array.from(new Set(chapterIds.map((v) => v.trim()).filter(Boolean)));
  return clean.length > 0 ? clean.join(",") : null;
}

export function normalizeChapterKey(chapterIds?: string | string[] | null): string {
  const list = Array.isArray(chapterIds) ? chapterIds : parseChapterIds(chapterIds);
  const clean = Array.from(new Set(list.map((v) => v.trim()).filter(Boolean))).sort();
  return clean.length > 0 ? clean.join(",") : "all";
}

export function formatChapterSummary(
  chapters: Array<{ id: string; name: string }>,
  chapterIds: string[],
): string | null {
  if (chapterIds.length === 0) return null;
  const chapterNameById = new Map(chapters.map((c) => [c.id, c.name]));
  const orderedNames = chapterIds
    .map((cid) => chapterNameById.get(cid))
    .filter((name): name is string => Boolean(name));

  if (orderedNames.length === 0) {
    return chapterIds.length > 1 ? `${chapterIds.length}개 챕터` : null;
  }
  if (orderedNames.length === 1) return orderedNames[0];
  if (orderedNames.length === 2) return `${orderedNames[0]}, ${orderedNames[1]}`;
  return `${orderedNames[0]}, ${orderedNames[1]} 외 ${orderedNames.length - 2}개`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function filterWordsByChapters<T = any>(
  words: T[],
  chapterParamOrIds?: string | string[] | null,
): T[] {
  const ids = Array.isArray(chapterParamOrIds)
    ? chapterParamOrIds.filter(Boolean)
    : parseChapterIds(chapterParamOrIds);
  if (ids.length === 0) return words;
  const idSet = new Set(ids);
  return words.filter((w) => {
    const chapterId = (w as { chapter_id?: string | null }).chapter_id;
    return Boolean(chapterId && idSet.has(chapterId));
  });
}

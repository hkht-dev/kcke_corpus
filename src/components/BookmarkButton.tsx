/** Save/unsave any item. Owned by the "me" feature. kind: verse | lecture | letter | chapter | qa | word | place | person */
export interface BookmarkTarget { kind: string; id: string; title: string; href: string }
export function BookmarkButton(_: BookmarkTarget & { className?: string }) { return null; }

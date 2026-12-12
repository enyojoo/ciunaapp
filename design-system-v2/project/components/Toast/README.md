# Toast, Skeleton, EmptyState
- **Toast:** ink pill above the tab bar, 3s, one optional action ("Undo"). Success and info are neutral; only failures use `destructive`. No exclamation marks on money.
- **Skeleton:** only on a true first load with no cache, matching the layout of the content that replaces it; cross-fade to content in 160ms. Never over cached data. Static under reduced motion.
- **EmptyState:** a glyph in a 72px well, one sentence of what is missing and why, one action. Written for each list: first-load, empty, error with retry, offline with cached data.

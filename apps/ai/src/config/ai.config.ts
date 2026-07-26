import ENV from "./env";

function normalizeStart(value: number | undefined) {
  if (!Number.isInteger(value) || value == null || value < 1) {
    return 1;
  }

  return value;
}

function normalizeEnd(value: number | undefined) {
  if (!Number.isInteger(value) || value == null || value < 0) {
    return 0;
  }

  return value;
}

export const AI_CONFIG = {
  categorization: {
    range: {
      end: normalizeEnd(ENV.CATEGORIZE_END),
      start: normalizeStart(ENV.CATEGORIZE_START),
    },
  },
  storeContent: {
    range: {
      end: normalizeEnd(ENV.STORE_CONTENT_END),
      start: normalizeStart(ENV.STORE_CONTENT_START),
    },
  },
  menuContent: {
    range: {
      end: normalizeEnd(ENV.MENU_CONTENT_END),
      start: normalizeStart(ENV.MENU_CONTENT_START),
    },
  },
  popularity: {
    range: {
      end: normalizeEnd(ENV.POPULARITY_END),
      start: normalizeStart(ENV.POPULARITY_START),
    },
  },
} as const;

export function resolveRange(args: { end?: number; start?: number }) {
  const start = normalizeStart(args.start ?? AI_CONFIG.categorization.range.start); // 1 이면 처음부터
  const rawEnd = args.end ?? AI_CONFIG.categorization.range.end; // 0이면 끝까지

  return {
    end: rawEnd == null || rawEnd < 1 ? undefined : rawEnd,
    start,
  };
}

export function resolveStoreContentRange(args: {
  end?: number;
  start?: number;
}) {
  const start = normalizeStart(args.start ?? AI_CONFIG.storeContent.range.start);
  const rawEnd = args.end ?? AI_CONFIG.storeContent.range.end;

  return {
    end: rawEnd == null || rawEnd < 1 ? undefined : rawEnd,
    start,
  };
}

export function resolveMenuContentRange(args: {
  end?: number;
  start?: number;
}) {
  const start = normalizeStart(args.start ?? AI_CONFIG.menuContent.range.start);
  const rawEnd = args.end ?? AI_CONFIG.menuContent.range.end;

  return {
    end: rawEnd == null || rawEnd < 1 ? undefined : rawEnd,
    start,
  };
}

export function resolvePopularityRange(args: {
  end?: number;
  start?: number;
}) {
  const start = normalizeStart(args.start ?? AI_CONFIG.popularity.range.start);
  const rawEnd = args.end ?? AI_CONFIG.popularity.range.end;

  return {
    end: rawEnd == null || rawEnd < 1 ? undefined : rawEnd,
    start,
  };
}

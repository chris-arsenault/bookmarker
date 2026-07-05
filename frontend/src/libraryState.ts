import type { LibraryItemDetail, LibraryItemSummary, TagCorpusEntry } from "./types";

export type LibraryState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      items: LibraryItemSummary[];
      tags: TagCorpusEntry[];
      selectedItemId: string | null;
      selectedDetail: LibraryItemDetail | null;
      paging: LibraryPaging;
    };

export type LibraryPaging = {
  hasMore: boolean;
  nextOffset: number;
  status: "idle" | "loading" | "error";
  errorMessage: string | null;
};

export type LibraryViewModel = {
  status: LibraryState["status"];
  items: LibraryItemSummary[];
  tags: TagCorpusEntry[];
  paging: LibraryPaging;
  isEmpty: boolean;
  selectedItem: LibraryItemSummary | null;
  selectedDetail: LibraryItemDetail | null;
  hasPendingArchive: boolean;
  hasFailedArchive: boolean;
  errorMessage: string | null;
};

export function createLibraryViewModel(state: LibraryState): LibraryViewModel {
  if (state.status !== "ready") {
    return inactiveViewModel(state);
  }
  const selectedItem = selectedSummary(state.items, state.selectedItemId);
  return {
    status: state.status,
    items: state.items,
    tags: state.tags,
    paging: state.paging,
    isEmpty: state.items.length === 0,
    selectedItem,
    selectedDetail: state.selectedDetail,
    hasPendingArchive: hasArchiveStatus(state.items, "pending"),
    hasFailedArchive: hasArchiveStatus(state.items, "failed"),
    errorMessage: null,
  };
}

export function readyLibraryState(
  items: LibraryItemSummary[],
  tags: TagCorpusEntry[],
  paging: Pick<LibraryPaging, "hasMore" | "nextOffset"> = {
    hasMore: false,
    nextOffset: items.length,
  }
): LibraryState {
  return {
    status: "ready",
    items,
    tags,
    selectedItemId: items[0]?.id ?? null,
    selectedDetail: null,
    paging: idlePaging(paging),
  };
}

export function selectLibraryItem(state: LibraryState, itemId: string): LibraryState {
  if (state.status !== "ready") {
    return state;
  }
  return {
    ...state,
    selectedItemId: itemId,
  };
}

export function clearSelectedItem(state: LibraryState): LibraryState {
  if (state.status !== "ready") {
    return state;
  }
  return {
    ...state,
    selectedItemId: null,
    selectedDetail: null,
  };
}

export function replaceSelectedDetail(
  state: LibraryState,
  detail: LibraryItemDetail
): LibraryState {
  if (state.status !== "ready") {
    return state;
  }
  return {
    ...state,
    selectedItemId: detail.summary.id,
    selectedDetail: detail,
  };
}

export function applyUpdatedItemSummary(
  state: LibraryState,
  summary: LibraryItemSummary
): LibraryState {
  if (state.status !== "ready") {
    return state;
  }
  return {
    ...state,
    items: state.items.map((item) => (item.id === summary.id ? summary : item)),
    selectedDetail: updatedSelectedDetail(state.selectedDetail, summary),
  };
}

export function appendLibraryPage(
  state: LibraryState,
  items: LibraryItemSummary[],
  paging: Pick<LibraryPaging, "hasMore" | "nextOffset">
): LibraryState {
  if (state.status !== "ready") {
    return state;
  }
  return {
    ...state,
    items: appendUniqueItems(state.items, items),
    paging: idlePaging(paging),
  };
}

export function setLibraryPageLoading(state: LibraryState): LibraryState {
  if (state.status !== "ready" || !state.paging.hasMore || state.paging.status === "loading") {
    return state;
  }
  return {
    ...state,
    paging: { ...state.paging, status: "loading", errorMessage: null },
  };
}

export function setLibraryPageError(state: LibraryState, message: string): LibraryState {
  if (state.status !== "ready") {
    return state;
  }
  return {
    ...state,
    paging: { ...state.paging, status: "error", errorMessage: message },
  };
}

export function replaceTagCorpus(state: LibraryState, tags: TagCorpusEntry[]): LibraryState {
  if (state.status !== "ready") {
    return state;
  }
  return {
    ...state,
    tags,
  };
}

function inactiveViewModel(state: Exclude<LibraryState, { status: "ready" }>): LibraryViewModel {
  return {
    status: state.status,
    items: [],
    tags: [],
    paging: idlePaging({ hasMore: false, nextOffset: 0 }),
    isEmpty: true,
    selectedItem: null,
    selectedDetail: null,
    hasPendingArchive: false,
    hasFailedArchive: false,
    errorMessage: state.status === "error" ? state.message : null,
  };
}

function appendUniqueItems(currentItems: LibraryItemSummary[], nextItems: LibraryItemSummary[]) {
  const seen = new Set(currentItems.map((item) => item.id));
  const uniqueNextItems = nextItems.filter((item) => !seen.has(item.id));
  return [...currentItems, ...uniqueNextItems];
}

function idlePaging(paging: Pick<LibraryPaging, "hasMore" | "nextOffset">): LibraryPaging {
  return {
    ...paging,
    status: "idle",
    errorMessage: null,
  };
}

function selectedSummary(items: LibraryItemSummary[], selectedItemId: string | null) {
  if (!selectedItemId) {
    return null;
  }
  return items.find((item) => item.id === selectedItemId) ?? items[0] ?? null;
}

function updatedSelectedDetail(
  detail: LibraryItemDetail | null,
  summary: LibraryItemSummary
): LibraryItemDetail | null {
  if (!detail || detail.summary.id !== summary.id) {
    return detail;
  }
  return {
    ...detail,
    summary,
  };
}

function hasArchiveStatus(
  items: LibraryItemSummary[],
  archiveStatus: LibraryItemSummary["archive_status"]
) {
  return items.some((item) => item.archive_status === archiveStatus);
}

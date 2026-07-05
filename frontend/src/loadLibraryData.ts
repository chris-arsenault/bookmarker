import type { ApiClient } from "./api";
import { previewUrlsForItems } from "./itemPreviewUrls";
import { libraryFiltersToApiFilters, type LibraryFilters } from "./libraryFilters";
import { updateCursorString } from "./libraryUpdates";

export const LIBRARY_PAGE_SIZE = 10;

export async function loadLibraryData(apiClient: ApiClient, filters: LibraryFilters) {
  const [items, tags, updates] = await Promise.all([
    listLibraryPageItems(apiClient, filters, 0),
    apiClient.listTags(),
    apiClient.listItemUpdates(),
  ]);
  return {
    items,
    tags,
    thumbnailUrls: await previewUrlsForItems(apiClient, items),
    paging: pageState(items, 0),
    updatesCursor: updateCursorString(updates.cursor),
  };
}

export async function loadLibraryPage(
  apiClient: ApiClient,
  filters: LibraryFilters,
  offset: number
) {
  const items = await listLibraryPageItems(apiClient, filters, offset);
  return {
    items,
    thumbnailUrls: await previewUrlsForItems(apiClient, items),
    paging: pageState(items, offset),
  };
}

async function listLibraryPageItems(apiClient: ApiClient, filters: LibraryFilters, offset: number) {
  return apiClient.listItems({
    ...libraryFiltersToApiFilters(filters),
    limit: LIBRARY_PAGE_SIZE,
    offset,
  });
}

function pageState(items: unknown[], offset: number) {
  return {
    hasMore: items.length === LIBRARY_PAGE_SIZE,
    nextOffset: offset + items.length,
  };
}

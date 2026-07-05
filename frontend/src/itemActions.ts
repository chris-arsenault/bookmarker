import type { ApiClient } from "./api";
import type { LibraryItemSummary } from "./types";
import { itemCopyValue } from "./itemDisplay";

type ItemDetailLoader = Pick<ApiClient, "getItem">;

export type ClipboardWriter = {
  writeText: (value: string) => Promise<void> | void;
};

export async function copyCanonicalLink(
  item: LibraryItemSummary,
  clipboard: ClipboardWriter = browserClipboard()
) {
  const value = itemCopyValue(item);
  await clipboard.writeText(value);
  return value;
}

export async function copyLibraryItem(
  apiClient: ItemDetailLoader,
  item: LibraryItemSummary,
  clipboard: ClipboardWriter = browserClipboard()
) {
  const copySource = item.text ? (await apiClient.getItem(item.id)).summary : item;
  return copyCanonicalLink(copySource, clipboard);
}

function browserClipboard(): ClipboardWriter {
  return navigator.clipboard;
}

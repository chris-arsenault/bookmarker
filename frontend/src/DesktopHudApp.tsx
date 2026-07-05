import { useEffect, useMemo, useState } from "react";
import { ApiClient } from "./api";
import { createAuthClient, type AuthState } from "./auth";
import { desktopBridge } from "./desktopBridge";
import { formatDate } from "./dateDisplay";
import { copyLibraryItem, type ClipboardWriter } from "./itemActions";
import { itemFeedMeta, itemTitle } from "./itemDisplay";
import type { LibraryItemSummary } from "./types";

const authClient = createAuthClient();

export function DesktopHudApp() {
  const apiClient = useMemo(
    () =>
      new ApiClient({
        getAccessToken: (request) => authClient.getAccessToken(request),
      }),
    []
  );
  const [authState, setAuthState] = useState<AuthState>(authClient.getState());
  const [items, setItems] = useState<LibraryItemSummary[]>([]);

  useEffect(() => {
    const unsubscribe = authClient.subscribe(setAuthState);
    authClient.init().catch(() => {});
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (authState.status !== "signed-in") {
      return;
    }
    apiClient
      .listItems({ inboxStatus: "unsorted", limit: 8 })
      .then(setItems)
      .catch(() => setItems([]));
  }, [apiClient, authState.status]);

  if (authState.status !== "signed-in") {
    return (
      <main className="desktop-hud">
        <p>Sign in from the vault window</p>
      </main>
    );
  }
  return (
    <main className="desktop-hud">
      <h1>HUD</h1>
      <div className="desktop-hud-list">
        {items.map((item) => (
          <button
            className="desktop-hud-item"
            key={item.id}
            onClick={() => copyHudItem(apiClient, item)}
            type="button"
          >
            <span>{itemTitle(item)}</span>
            <small>{itemFeedMeta(item, formatDate(item.created_at))}</small>
          </button>
        ))}
      </div>
    </main>
  );
}

function copyHudItem(apiClient: ApiClient, item: LibraryItemSummary) {
  copyLibraryItem(apiClient, item, hudClipboard()).catch(() => {});
}

function hudClipboard(): ClipboardWriter {
  const bridge = desktopBridge();
  if (bridge) {
    return { writeText: (value) => bridge.writeClipboardText(value) };
  }
  return navigator.clipboard;
}

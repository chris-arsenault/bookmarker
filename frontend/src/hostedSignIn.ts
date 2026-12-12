import { defaultFetch, type FetchLike } from "./apiCore";
import type { StoredAuthSession } from "./authSessionStore";

// Web sign-in on the shared Ahara pool's managed login pages, so one Ahara
// session covers every Ahara app. The tokens land in the same stored session
// as a password sign-in, so refresh and API calls are unchanged. The desktop
// build loads from a local file, which a sign-in redirect cannot return to,
// and keeps the password form.

const pendingKey = "bookmarker.hostedSignIn";

export type HostedSignIn = {
  begin: () => Promise<void>;
  completeIfCallback: () => Promise<StoredAuthSession | null>;
  endSession: () => void;
};

export type HostedSignInConfig = {
  cognitoDomain: string;
  cognitoClientId: string;
};

type Pending = { verifier: string; state: string; returnTo: string };

type TokenResponse = Partial<{ id_token: string; access_token: string; refresh_token: string }>;

export function createHostedSignIn(
  config: HostedSignInConfig,
  fetchImpl: FetchLike = defaultFetch
): HostedSignIn | null {
  if (!config.cognitoDomain || typeof window === "undefined") {
    return null;
  }
  if (window.location.protocol !== "https:") {
    return null;
  }
  const origin = `https://${config.cognitoDomain}`;
  return {
    begin: async () => window.location.assign(await authorizeUrl(origin, config.cognitoClientId)),
    completeIfCallback: () => completeIfCallback(origin, config.cognitoClientId, fetchImpl),
    endSession: () => window.location.assign(logoutUrl(origin, config.cognitoClientId)),
  };
}

export async function authorizeUrl(origin: string, clientId: string): Promise<string> {
  const verifier = randomToken(32);
  const state = randomToken(16);
  const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const pending: Pending = { verifier, state, returnTo };
  sessionStorage.setItem(pendingKey, JSON.stringify(pending));
  const url = new URL(`${origin}/oauth2/authorize`);
  url.search = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    scope: "openid email profile",
    redirect_uri: redirectUri(),
    state,
    code_challenge: await challengeFor(verifier),
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

export async function completeIfCallback(
  origin: string,
  clientId: string,
  fetchImpl: FetchLike
): Promise<StoredAuthSession | null> {
  const params = new URLSearchParams(window.location.search);
  if (!params.has("state") || !(params.has("code") || params.has("error"))) {
    return null;
  }
  const pending = takePending();
  window.history.replaceState(null, "", pending?.returnTo.startsWith("/") ? pending.returnTo : "/");
  const code = params.get("code");
  if (!pending || !code || params.get("state") !== pending.state) {
    throw new Error("This sign-in response does not match a sign-in started here. Sign in again.");
  }
  const response = await fetchImpl(`${origin}/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      code,
      redirect_uri: redirectUri(),
      code_verifier: pending.verifier,
    }).toString(),
  });
  if (!response.ok) {
    throw new Error(`Sign-in failed (${response.status}). Sign in again.`);
  }
  return storedSession((await response.json()) as TokenResponse);
}

function storedSession(tokens: TokenResponse): StoredAuthSession {
  const { id_token: idToken, access_token: accessToken, refresh_token: refreshToken } = tokens;
  if (!idToken || !accessToken || !refreshToken) {
    throw new Error("Sign-in returned incomplete tokens. Sign in again.");
  }
  const username = jwtPayload(accessToken).username;
  if (typeof username !== "string" || username.length === 0) {
    throw new Error("Sign-in returned a token without a username.");
  }
  return { username, idToken, accessToken, refreshToken };
}

function logoutUrl(origin: string, clientId: string): string {
  const url = new URL(`${origin}/logout`);
  url.search = new URLSearchParams({ client_id: clientId, logout_uri: redirectUri() }).toString();
  return url.toString();
}

function takePending(): Pending | null {
  const saved = sessionStorage.getItem(pendingKey);
  sessionStorage.removeItem(pendingKey);
  if (!saved) {
    return null;
  }
  try {
    return JSON.parse(saved) as Pending;
  } catch {
    return null;
  }
}

function redirectUri(): string {
  return `${window.location.origin}/`;
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

function randomToken(length: number): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(length)));
}

function base64Url(bytes: Uint8Array): string {
  let text = "";
  bytes.forEach((byte) => {
    text += String.fromCharCode(byte);
  });
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

function jwtPayload(token: string): Record<string, unknown> {
  const part = token.split(".")[1] ?? "";
  return JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as Record<string, unknown>;
}

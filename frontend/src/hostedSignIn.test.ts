// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from "vitest";
import { authorizeUrl, completeIfCallback, createHostedSignIn } from "./hostedSignIn";

const origin = "https://auth.example.test";
const clientId = "linkdropclient";

function jwt(claims: Record<string, unknown>) {
  const encode = (value: unknown) =>
    btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  return `${encode({ alg: "none" })}.${encode(claims)}.sig`;
}

async function returnFromSignIn(path: string) {
  window.history.replaceState(null, "", path);
  const url = new URL(await authorizeUrl(origin, clientId));
  window.history.replaceState(null, "", `/?code=the-code&state=${url.searchParams.get("state")}`);
  return url;
}

describe("hosted sign-in", () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("hosted_sign_in_is_unavailable_off_https_so_desktop_keeps_passwords", () => {
    expect(
      createHostedSignIn({ cognitoDomain: "auth.example.test", cognitoClientId: clientId })
    ).toBeNull();
  });

  it("hosted_sign_in_sends_an_s256_pkce_request_to_the_pool", async () => {
    const url = await returnFromSignIn("/");
    expect(`${url.origin}${url.pathname}`).toBe(`${origin}/oauth2/authorize`);
    expect(url.searchParams.get("client_id")).toBe(clientId);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("redirect_uri")).toBe(`${window.location.origin}/`);
  });

  it("hosted_sign_in_exchanges_the_code_for_a_stored_session_and_restores_the_path", async () => {
    await returnFromSignIn("/links?view=all");
    const verifier = JSON.parse(sessionStorage.getItem("bookmarker.hostedSignIn") ?? "{}").verifier;
    const tokens = {
      id_token: jwt({ sub: "sub" }),
      access_token: jwt({ username: "chris" }),
      refresh_token: "refresh",
    };
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify(tokens)));

    const stored = await completeIfCallback(origin, clientId, fetchImpl);

    expect(stored).toEqual({
      username: "chris",
      idToken: tokens.id_token,
      accessToken: tokens.access_token,
      refreshToken: "refresh",
    });
    const body = new URLSearchParams(String(fetchImpl.mock.calls[0][1].body));
    expect(body.get("code_verifier")).toBe(verifier);
    expect(`${window.location.pathname}${window.location.search}`).toBe("/links?view=all");
  });

  it("hosted_sign_in_refuses_a_state_it_did_not_issue", async () => {
    await returnFromSignIn("/");
    window.history.replaceState(null, "", "/?code=the-code&state=forged");
    const fetchImpl = vi.fn();

    await expect(completeIfCallback(origin, clientId, fetchImpl)).rejects.toThrow("does not match");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("hosted_sign_in_ignores_an_ordinary_page_load", async () => {
    await expect(completeIfCallback(origin, clientId, vi.fn())).resolves.toBeNull();
  });
});

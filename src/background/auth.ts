import type { Session } from "../shared/api-types";
import { GOOGLE_CLIENT_ID } from "../shared/config";
import { ApiError } from "../shared/protocol";
import { callApi } from "./api";

/** Opens the window of Google and exchanges its answer for a session of the service. */
export async function signIn(canChooseAccount = true): Promise<Session> {
  const nonce = crypto.randomUUID();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    response_type: "id_token",
    redirect_uri: chrome.identity.getRedirectURL(),
    scope: "openid email profile",
    ...(canChooseAccount && { prompt: "select_account" }),
    nonce,
  }).toString();

  let answer: string | undefined;
  try {
    answer = await chrome.identity.launchWebAuthFlow({ url: url.href, interactive: true });
  } catch {
    // The window was closed. Google shows its own errors inside of it.
    throw new ApiError("sign_in_required");
  }

  const idToken = answer && new URLSearchParams(new URL(answer).hash.slice(1)).get("id_token");
  if (!idToken || readNonce(idToken) !== nonce) throw new ApiError("google_token_invalid");
  return callApi<Session>({ method: "POST", path: "session/google", body: { idToken } });
}

function readNonce(idToken: string): unknown {
  try {
    const payload = idToken.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    return JSON.parse(atob(payload)).nonce;
  } catch {
    return undefined;
  }
}

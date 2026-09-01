export const COOKIE_NAME = "app_session_id";
export const OAUTH_STATE_COOKIE = "__Host-oauth_state";
export type OAuthState = { redirectUri?: string; nonce?: string };
export function encodeOAuthState(value: OAuthState) { return btoa(unescape(encodeURIComponent(JSON.stringify(value)))); }
export function decodeOAuthState(value?: string): OAuthState { try { return JSON.parse(decodeURIComponent(escape(atob(value ?? "")))) as OAuthState; } catch { return {}; } }

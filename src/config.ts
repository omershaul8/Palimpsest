/**
 * Google sign-in for keeping characters in the user's own Drive. The OAuth client ID is public (every visitor's browser
 * gets it), so it belongs in the repository. Empty = sign-in is off; everything else works without it.
 */
export const GOOGLE_CLIENT_ID = '411254107481-c90ab07kafquakeappvilh4jl5m0d8ve.apps.googleusercontent.com';

/** Addresses the client ID allows sign-in from (its "Authorised JavaScript origins" in Google Cloud). */
export const GOOGLE_ORIGINS = [
  'https://palimpsest-tome.web.app',
  'https://palimpsest-tome.firebaseapp.com',
  'https://omershaul8.github.io',
  'http://localhost:5173',
];

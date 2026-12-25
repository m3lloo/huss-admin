/** Firebase calls this "config", not a secret: the Firestore rules decide who can read. Steps in README.md. */
export const firebaseConfig = {
  apiKey: "AIzaSyBsvy0ByvACgNFWoNO88MFNbXrpw3JLtnw",
  authDomain: "huss-b9e26.firebaseapp.com",
  projectId: "huss-b9e26",
};

export const isConfigured = firebaseConfig.apiKey !== "";

export const GITHUB_REPO = "m3lloo/huss";
export const RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;

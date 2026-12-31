const KEY = "recentLinks";

export function loadLinks() {
  try {
    const links = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(links) ? links : [];
  } catch {
    return [];
  }
}

export function saveLinks(links) {
  try {
    localStorage.setItem(KEY, JSON.stringify(links));
  } catch {
    // Storage can be blocked; the app still works without history
  }
}

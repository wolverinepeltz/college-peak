// Remembers, in this browser only, which access codes were entered correctly, so the code screen is skipped next time.
// It keeps the code's fingerprint (the same one that's in the survey file), never the code itself.
const KEY = "college-peak-access";

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function isRemembered(hash) {
  return !!hash && load().includes(hash);
}

export function remember(hash) {
  try {
    const list = load();
    if (!list.includes(hash)) localStorage.setItem(KEY, JSON.stringify([...list, hash]));
  } catch {
    // Private browsing or storage turned off: the code screen just shows each time.
  }
}

export function hasAny() {
  return load().length > 0;
}

export function forgetAll() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

// Shows the "Forget this device" link when something is remembered. Clearing goes back to the code screen,
// and drops any code in the link so it isn't remembered again straight away.
export function setUpForget(button) {
  if (!button) return;
  button.hidden = !hasAny();
  button.addEventListener("click", () => {
    forgetAll();
    const url = new URL(window.location.href);
    url.searchParams.delete("code");
    window.location.replace(url.toString());
  });
}

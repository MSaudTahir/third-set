// A link that opens the game at somebody's table: /?join=CODE.
export const inviteLink = (code) => `${location.origin}/?join=${code}`;
// Nobody else can open an address that means "this computer".
export const onlyHere = /^(localhost|127\.|\[::1\])/.test(location.hostname);

// A link that makes a TV or tablet the table.
export const tableLink = (code) => `${location.origin}/?table=${code}`;

// The code this page was opened with, taken out of the address so that a reload doesn't ask again.
const isCode = (code) => /^[A-Z2-9]{4}$/.test(code);
function takeParam(name) {
  const value = new URLSearchParams(location.search).get(name);
  if (value !== null) history.replaceState(null, '', location.pathname + location.hash);
  return value?.toUpperCase();
}
export function takeInvite() {
  const code = takeParam('join') || '';
  return isCode(code) ? code : '';
}
// /?table=CODE shows that table, and /?table opens a new one.
export function takeTable() {
  const code = takeParam('table');
  return code === undefined ? '' : isCode(code) ? code : 'new';
}

// The phone's own share sheet where there is one, otherwise the clipboard. Resolves to what happened.
export async function share(code, url = inviteLink(code), text = `Join my Third Set game: ${code}`) {
  if (navigator.share && document.documentElement.classList.contains('touch')) {
    try { await navigator.share({ title: 'Third Set', text, url }); return 'shared'; } catch (err) { if (err.name === 'AbortError') return 'closed'; }
  }
  try { await navigator.clipboard.writeText(url); return 'copied'; } catch { return 'failed'; }
}

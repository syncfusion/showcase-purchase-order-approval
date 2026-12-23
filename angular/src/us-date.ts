// Date-only arithmetic in UTC keeps validation independent of the browser timezone.
export function calendarDate(iso: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !iso.startsWith('0000') &&
    Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso);
}

export function toISO(value: string) {
  const parts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!parts) return '';
  const iso = `${parts[3]}-${parts[1]}-${parts[2]}`;
  return calendarDate(iso) ? iso : '';
}

export function validDatePrefix(value: string): boolean {
  if (value.length >= 10) return !!toISO(value);
  if (!/^(?:[01]?|(?:0[1-9]|1[0-2])(?:\/(?:[0-3]?|(?:0[1-9]|[12]\d|3[01])(?:\/\d{0,3})?))?)$/.test(value)) return false;
  // A leap year allows February 29 while the year is still being typed.
  return value.length < 5 || !!toISO(value.slice(0,5) + '/2000');
}

// The viewer recreates its input nodes when it zooms. Handle their events on the
// surrounding workspace, before EJ2 writes the change to its PDF model.
export function watchDates(host: HTMLElement, active: () => boolean, feedback: (text: string) => void) {
  const listeners = new AbortController();
  const originals = new WeakMap<HTMLInputElement, string>();
  function handle(event: Event) {
    const input = event.target;
    if (!active() || !(input instanceof HTMLInputElement)) return;
    if (input.type !== 'text' || !['buyerDate','managerDate'].includes(input.name)) return;
    const role = input.name === 'managerDate' ? 'Manager' : 'Buyer';
    const reject = () => feedback(`${role} date must be a valid MM/DD/YYYY date, for example 12/21/2026.`);
    if (event.type === 'focus') {
      originals.set(input, toISO(input.value) ? input.value : '');
      return;
    }
    if (event.type === 'beforeinput' || event.type === 'paste') {
      const paste = event instanceof ClipboardEvent;
      const text = paste ? event.clipboardData?.getData('text/plain') : (event as InputEvent).data;
      if (!text) return;
      const next = input.value.slice(0,input.selectionStart ?? 0) + text +
        input.value.slice(input.selectionEnd ?? input.value.length);
      if (!(paste ? toISO(next) : validDatePrefix(next))) {
        event.preventDefault();
        reject();
      }
      return;
    }
    const draft = event.type === 'input';
    if (input.value && !(draft ? validDatePrefix(input.value) : toISO(input.value))) {
      input.value = originals.get(input) ?? '';
      reject();
    } else if (draft || (event.type === 'change' && input.value)) {
      feedback('');
    }
  }
  for (const name of ['focus','paste','beforeinput','input','change','blur']) {
    host.addEventListener(name,handle,{capture:true,signal:listeners.signal});
  }
  return () => listeners.abort();
}

import { expect, test } from 'vitest';
import fixture from '../public/order.json';
import { review, totals, validateOrder, sampleImageFor, type Widget } from './review-model';

function order() {
  const data: unknown = structuredClone(fixture);
  validateOrder(data);
  return data;
}
function complete(): Widget[] {
  return [
    ...Object.entries({
      buyerName: 'Alex Morgan', managerName: 'Riley Chen', reviewNotes: '',
      buyerDate: '12/21/2026', managerDate: '12/22/2026', buyerSignature: 'ink', managerSignature: 'ink'
    }).map(([name, value]) => ({ id: name, name, value, type: name.endsWith('Signature') ? 'SignatureField' : 'Textbox' })),
    { name: 'decision', id: 'yes', value: 'Approve', isSelected: true },
    { name: 'decision', id: 'no', value: 'Request changes', isSelected: false }
  ];
}
test('order reconciles to the reference quote', () => {
  expect(totals(order())).toEqual({ subtotal: 486000, total: 500000, balance: 50000, warning: '' });
  expect(review(order(), complete()).status).toBe('Approved');
});
test('configuration errors', () => {
  const data = order();
  data.order.lines[0].sku = data.order.lines[1].sku;
  expect(() => validateOrder(data)).toThrow();
  expect(() => validateOrder({})).toThrow();
  data.order.lines.pop();
  data.order.lines[1].sku = 'valid';
  data.order.lines[1].quantity = 2.5;
  expect(() => validateOrder(data)).toThrow();
});
test('budget limit and mismatches', () => {
  const data = order();
  data.budget.availableCents = 500000;
  expect(review(data, complete()).status).toBe('Approved');
  data.budget.availableCents--;
  expect(review(data, complete()).status).toBe('Review required');
  data.budget.availableCents++;
  data.quote.totalCents++;
  expect(review(data, complete()).status).toBe('Review required');
});
test('missing, conflicting or duplicate widgets block approval', () => {
  const fields = complete();
  expect(review(order(), fields.slice(1)).status).toBe('Review unavailable');
  expect(review(order(), fields.slice(0,-1)).status).toBe('Review unavailable');
  fields[1].id = fields[0].id;
  expect(review(order(), fields).status).toBe('Review unavailable');
});
test.each([
  ['buyerDate', '12/20/2026', 'Draft'], ['buyerSignature', '', 'Draft'], ['buyerName', ' ', 'Draft'],
  ['managerDate', '12/20/2026', 'Pending review'], ['managerDate', '02/29/2027', 'Pending review'],
  ['managerSignature', '', 'Pending review'], ['managerName', '', 'Pending review'],
])('%s = "%s" yields %s', (key, value, status) => {
  const fields = complete();
  fields.find(f => f.name === key)!.value = value;
  expect(review(order(), fields).status).toBe(status);
});
test('signatures alone never approve and changes require a reason', () => {
  const fields = complete();
  fields.find(f => f.id === 'yes')!.isSelected = false;
  expect(review(order(), fields).status).toBe('Pending review');
  fields.find(f => f.id === 'no')!.isSelected = true;
  const notes = fields.find(f => f.name === 'reviewNotes')!;
  notes.value = '   ';
  expect(review(order(), fields).status).toBe('Pending review');
  notes.value = 'Confirm delivery before installation.';
  expect(review(order(), fields).status).toBe('Changes requested');
});

test.each([
  ['buyerSignature', 'images/signature.png'],
  ['managerSignature', 'images/manager-signature.png'],
  ['otherSignature', undefined],
  [undefined, undefined],
])('selects the corresponding sample for %s', (name, path) => {
  expect(sampleImageFor(order(), name)).toBe(path);
});

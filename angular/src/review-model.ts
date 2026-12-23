import {calendarDate, toISO} from './us-date';
interface Line { sku: string; description: string; quantity: number; unitCents: number }
export interface OrderData {
  version: 1;
  documentUrl: string;
  exampleImageUrl: string;
  managerImageUrl: string;
  order: {
    id: string; company: string; supplier: string; issueDate: string; requiredBy: string;
    shipTo: string; terms: string; costCenter: string; currency: 'USD';
    lines: Line[]; deliveryCents: number; taxCents: number;
  };
  quote: { id: string; supplier: string; totalCents: number };
  budget: { costCenter: string; availableCents: number };
}

export function sampleImageFor(data: OrderData, fieldName?: string) {
  switch (fieldName) {
    case 'buyerSignature': return data.exampleImageUrl;
    case 'managerSignature': return data.managerImageUrl;
    default: return undefined;
  }
}

export interface Widget {
  name?: string; id?: string; type?: string; value?: unknown; isSelected?: boolean; isChecked?: boolean;
}

const nonempty = (v: unknown) => typeof v === 'string' && v.trim() !== '';
const amount = (v: number) => Number.isSafeInteger(v) && v >= 0;
export function validateOrder(raw: unknown): asserts raw is OrderData {
  const data = raw as OrderData;
  const o = data?.order;
  if (data?.version !== 1 || !o || !data.quote || !data.budget ||
      ![data.documentUrl, data.exampleImageUrl, data.managerImageUrl, o.id, o.company, o.supplier, o.shipTo,
        o.terms, o.costCenter, data.quote.id, data.quote.supplier, data.budget.costCenter].every(nonempty) ||
      o.currency !== 'USD' || !calendarDate(o.issueDate) || !calendarDate(o.requiredBy) || o.requiredBy < o.issueDate ||
      ![o.deliveryCents, o.taxCents, data.quote.totalCents, data.budget.availableCents].every(amount)) {
    throw new Error('Check the order file for missing details, invalid dates or invalid amounts.');
  }
  if (!Array.isArray(o.lines) || !o.lines.length ||
      o.lines.some(l => !l || !nonempty(l.sku) || !nonempty(l.description) ||
        !amount(l.quantity) || l.quantity === 0 || !amount(l.unitCents)) ||
      new Set(o.lines.map(l => l.sku.trim())).size !== o.lines.length || !amount(totals(data).total)) {
    throw new Error('Check line items for duplicate SKUs, missing details or invalid amounts.');
  }
}

export function totals({order, quote, budget}: OrderData) {
  const subtotal = order.lines.reduce((sum, line) => sum + line.unitCents * line.quantity, 0);
  const total = subtotal + order.deliveryCents + order.taxCents;
  const balance = budget.availableCents - total;
  const warnings = [
    order.supplier !== quote.supplier && 'Supplier differs from quote.',
    total !== quote.totalCents && 'Total differs from quote.',
    order.costCenter !== budget.costCenter && 'Budget cost center differs.',
    balance < 0 && 'Order exceeds available budget.',
  ].filter(Boolean);
  return { subtotal, total, balance, warning: warnings.join(' ') };
}

const required = ['buyerName', 'buyerDate', 'buyerSignature', 'managerName', 'managerDate', 'managerSignature', 'reviewNotes'];
export function review(data: OrderData, fields: readonly Widget[]) {
  const numbers = totals(data);
  const result = (status: string, next: string, tone = 'neutral') => ({ ...numbers, status, next, tone });
  const unavailable = () => result('Review unavailable', 'Restore the original form fields to review this order.', 'warning');
  const radios = fields.filter(f => f.name === 'decision');
  const selected = radios.filter(f => f.isSelected ?? f.isChecked);
  const options = new Set(radios.map(f => f.value));
  const widgets = fields.filter(f => f.name === 'decision' || required.includes(f.name ?? ''));
  if (widgets.some(w => !w.id) || new Set(widgets.map(w => w.id)).size !== widgets.length ||
      radios.length !== 2 || selected.length > 1 || !options.has('Approve') || !options.has('Request changes')) {
    return unavailable();
  }
  const values: Record<string, string> = {};
  for (const key of required) {
    const found = widgets.filter(f => f.name === key);
    if (found.length !== 1 || (key.endsWith('Signature') && found[0].type !== 'SignatureField')) return unavailable();
    values[key] = String(found[0].value ?? '').trim();
  }
  const buyer = toISO(values['buyerDate']);
  const manager = toISO(values['managerDate']);
  if (!values['buyerName']) return result('Draft', 'Enter the buyer’s name in the PDF.');
  if (!buyer || buyer < data.order.issueDate) return result('Draft', 'Enter a buyer date on or after the issue date (MM/DD/YYYY).');
  if (!values['buyerSignature']) return result('Draft', 'Sign the buyer field to start review.');
  const pending = (next: string) => result('Pending review', next, 'info');
  if (!values['managerName']) return pending('Enter the manager’s name.');
  if (!manager || manager < buyer) return pending('Enter a review date on or after the buyer date (MM/DD/YYYY).');
  if (!selected.length) return pending('Choose Approve or Request changes.');
  const changes = selected[0].value === 'Request changes';
  if (changes && !values['reviewNotes']) return pending('Describe the requested changes in Review notes.');
  if (!values['managerSignature']) return pending('Sign the manager field to complete review.');
  if (changes) return result('Changes requested', 'Return a marked copy to the buyer.', 'warning');
  if (numbers.warning) return result('Review required', 'Resolve the exception before approval.', 'warning');
  return result('Approved', 'Download the reviewed purchase order.', 'success');
}

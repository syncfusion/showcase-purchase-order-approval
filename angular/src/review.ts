import {MessageModule} from '@syncfusion/ej2-angular-notifications';
import {ButtonModule} from '@syncfusion/ej2-angular-buttons';
import { Component, Directive, ElementRef, Input, OnChanges, inject } from '@angular/core';
import { ChevronDown, ClipboardCheck, Wallet, FileText, createElement, type IconNode } from 'lucide';
import { review, type OrderData, type Widget } from './review-model';
export { validateOrder, type OrderData } from './review-model';

@Directive({selector: '[reviewIcon]', standalone: true, host: {'aria-hidden': 'true'}})
class ReviewIcon {
  private host = inject(ElementRef<HTMLElement>);
  @Input() set reviewIcon(node: IconNode) {
    this.host.nativeElement.replaceChildren(createElement(node, {width: 17, height: 17, 'stroke-width': 1.8}));
  }
}

@Component({
  selector: 'po-review',
  standalone: true,
  imports: [ReviewIcon, ButtonModule, MessageModule],
  styleUrl: './review.css',
  template: `
    <aside class="e-card review" aria-labelledby="review-heading">
      <div class="e-card-header">
        <div class="e-card-header-caption">
          <div class="e-card-header-title">
            <h2 id="review-heading">Order review</h2>
            <span class="status e-badge e-badge-pill" [attr.data-tone]="state.tone">{{state.status}}</span>
          </div>
        </div>
      </div>
      <div class="e-card-content">
        <div class="step" role="status" aria-atomic="true">
          <span [reviewIcon]="icons.ClipboardCheck"></span>
          <div><span class="sr-only">{{state.status}}. </span>{{state.next}}</div>
        </div>
        @if (state.warning) { <ejs-message class="warning" severity="Warning" [content]="state.warning"/> }
        <button ejs-button cssClass="e-flat" type="button" [attr.aria-expanded]="expanded" aria-controls="breakdown"
                (click)="expanded = !expanded">
          {{expanded ? 'Hide' : 'Show'}} order details <span [reviewIcon]="icons.ChevronDown"></span>
        </button>
        <div id="breakdown" [class.open]="expanded">
          <section>
            <h3><span [reviewIcon]="icons.FileText"></span>Quote comparison</h3>
            <dl>
              <div><dt>Quote {{orderData.quote.id}}</dt><dd>{{money(orderData.quote.totalCents)}}</dd></div>
              <div><dt>PO total</dt><dd>{{money(state.total)}}</dd></div>
              <div class="sum"><dt>Difference</dt><dd>{{money(state.total - orderData.quote.totalCents)}}</dd></div>
            </dl>
          </section>
          <section>
            <h3><span [reviewIcon]="icons.Wallet"></span>IT budget</h3>
            <dl>
              <div><dt>Available</dt><dd>{{money(orderData.budget.availableCents)}}</dd></div>
              <div><dt>This order</dt><dd>{{money(-state.total)}}</dd></div>
              <div class="sum"><dt>Remaining</dt><dd>{{money(state.balance)}}</dd></div>
            </dl>
            <div class="note">Sample budget · {{orderData.budget.costCenter}}</div>
          </section>
        </div>
      </div>
    </aside>
  `
})
export class ReviewComponent implements OnChanges {
  @Input({required: true}) orderData!: OrderData;
  @Input({required: true}) fields!: readonly Widget[];
  readonly icons = { ClipboardCheck, FileText, Wallet, ChevronDown };
  readonly usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  expanded = false;
  state!: ReturnType<typeof review>;

  ngOnChanges() { this.state = review(this.orderData, this.fields ?? []); }
  money(cents: number) { return this.usd.format(cents / 100); }
}

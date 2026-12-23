import {MessageModule} from '@syncfusion/ej2-angular-notifications';
import {CalendarModule, CalendarComponent} from '@syncfusion/ej2-angular-calendars';
import {Button} from '@syncfusion/ej2-buttons';
import {toISO, watchDates} from './us-date';
import {Component, Directive, ElementRef, ViewChild, ChangeDetectorRef, inject, OnDestroy} from '@angular/core';
import {ButtonModule,CheckBoxModule} from '@syncfusion/ej2-angular-buttons';
import {DialogModule,DialogComponent,createSpinner,showSpinner,hideSpinner} from '@syncfusion/ej2-angular-popups';
import {TextBoxModule} from '@syncfusion/ej2-angular-inputs';
import {
  AnnotationService, BookmarkViewService, FormDesignerService, FormFieldsService,
  LinkAnnotationService, MagnificationService, NavigationService, PageOrganizerService,
  PdfViewerComponent, PdfViewerModule, PrintService, TextSearchService,
  TextSelectionService, ThumbnailViewService, ToolbarService, FormFieldModel
} from '@syncfusion/ej2-angular-pdfviewer';
import { ReviewComponent } from './review';
import { validateOrder, OrderData, Widget, sampleImageFor } from './review-model';
import { Preview, fit, parseUrl } from './signing';

const cdn = 'https://cdn.syncfusion.com/ej2/35.1.37/dist/ej2-pdfviewer-lib';
const absolute = (path:string)=>new URL(path,document.baseURI).href;

@Directive({selector:'[poSpinner]', standalone:true})
class LoadingSpinner implements OnDestroy {
  private host = inject(ElementRef<HTMLElement>).nativeElement;
  ngAfterViewInit() {
    createSpinner({target:this.host, width:32});
    showSpinner(this.host);
  }
  ngOnDestroy() { hideSpinner(this.host); }
}

@Component({
  selector:'po-app', standalone:true, templateUrl:'./app.html',
  imports:[LoadingSpinner,CalendarModule,MessageModule,ButtonModule,CheckBoxModule,DialogModule,TextBoxModule,PdfViewerModule,ReviewComponent],
  providers:[AnnotationService,BookmarkViewService,FormDesignerService,FormFieldsService,
    LinkAnnotationService,MagnificationService,NavigationService,PageOrganizerService,
    PrintService,TextSearchService,TextSelectionService,ThumbnailViewService,ToolbarService]
})
export class App implements OnDestroy {
  @ViewChild('viewer') viewer?: PdfViewerComponent;
  @ViewChild('dialog') dialog!: DialogComponent;
  private cd = inject(ChangeDetectorRef);
  data?: OrderData;
  documentPath = '';
  resource = cdn;
  local = false;
  sample = true;
  loading = true;
  failure = '';
  fields: Widget[] = [];
  custom = true;
  url = '';
  message = '';
  error = false;
  ready = false;
  selected?: FormFieldModel;
  private preview = new Preview();
  private previous = '';
  private watch = window.setInterval(()=>this.snapshot(),250);
  private timeout?: number;
  private canvas() { return document.querySelector<HTMLCanvasElement>('#preview')!; }
  // Keep the entire vendor notice visible without covering the order controls.
  private layout = new ResizeObserver(()=>this.resizeViewer());
  private resizeViewer(){
    if(!this.viewer || this.loading) return;
    this.viewer.updateViewerContainer();
    if(window.innerWidth < 900) this.viewer.magnification.fitToWidth();
  }
  dateMessage = '';
  @ViewChild('calendarDialog') calendarDialog!: DialogComponent;
  @ViewChild('calendar') calendar!: CalendarComponent;
  private dateTarget?: HTMLInputElement;
  private dateButtons = new Map<HTMLInputElement, {button: Button, events: AbortController}>();

  // The PDF Viewer owns these inputs and recreates them during zoom and undo.
  // Keep the original inputs as the source of truth for PDF export.
  private attachCalendar(input: HTMLInputElement) {
    const parent = input.parentElement;
    if (!parent || this.dateButtons.has(input)) return;
    const label = input.name === 'buyerDate' ? 'Buyer date' : 'Manager date';
    input.setAttribute('aria-label', label + ' (MM/DD/YYYY)');
    input.setAttribute('aria-keyshortcuts', 'Alt+ArrowDown');
    input.placeholder = 'MM/DD/YYYY';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.setAttribute('aria-label', 'Choose ' + label.toLowerCase());
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.title = 'Choose date (Alt + Down)';
    parent.appendChild(trigger);
    const button = new Button({cssClass:'po-calendar e-flat', iconCss:'e-icons e-day'}, trigger);
    const events = new AbortController();
    const open = () => {
      if (input.readOnly || input.disabled || !this.sample) return;
      const iso = toISO(input.value);
      this.calendarDialog.header = label;
      this.calendar.setProperties({value: iso ? new Date(iso + 'T00:00:00') : null});
      this.dateTarget = input;
      this.calendarDialog.show();
    };
    trigger.addEventListener('click', open, {signal:events.signal});
    input.addEventListener('keydown', event => {
      if (event.altKey && event.key === 'ArrowDown') {
        event.preventDefault();
        open();
      }
    }, {signal:events.signal});
    this.dateButtons.set(input, {button, events});
  }
  private releaseCalendars(all = false) {
    for (const [input, {button, events}] of this.dateButtons) {
      if (!all && input.isConnected && button.element.isConnected) continue;
      events.abort();
      const trigger = button.element;
      button.destroy();
      trigger.remove();
      this.dateButtons.delete(input);
    }
  }
  chooseDate(value: Date) {
    const input = this.dateTarget;
    if (!input || !value || !this.sample || !input.isConnected || input.readOnly || input.disabled) return;
    const two = (v:number) => String(v).padStart(2,'0');
    input.value = [two(value.getMonth()+1),two(value.getDate()),String(value.getFullYear()).padStart(4,'0')].join('/');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
    this.calendarDialog.hide();
  }
  calendarClosed() {
    this.dateTarget?.focus({preventScroll:true});
    this.dateTarget = undefined;
  }
  private stopDates?: () => void;
  ngAfterViewInit(){
    const workspace = document.querySelector<HTMLElement>('.workspace')!;
    this.layout.observe(workspace);
    this.stopDates = watchDates(workspace, () => this.sample, message => {
      this.dateMessage = message;
      this.cd.markForCheck();
    });
  }
  private banner?: Element;
  private bannerSize = new ResizeObserver(()=>this.offsetHeader());
  private bannerChanges = new MutationObserver(()=>this.offsetHeader());
  private offsetHeader(){
    const banner = document.querySelector('.sf-license-validation-banner') || undefined;
    if (banner !== this.banner) {
      this.bannerSize.disconnect();
      this.banner = banner;
      if(banner) this.bannerSize.observe(banner);
    }
    const bottom = banner?.getBoundingClientRect().bottom || 0;
    document.body.style.setProperty('--notice-space', bottom ? (bottom+8)+'px' : '0px');
  }
  constructor(){
    this.bannerChanges.observe(document.body,{childList:true});
    this.offsetHeader();
    document.body.classList.add('custom-sign');
    void this.init();
  }
  ngOnDestroy(){
    this.releaseCalendars(true);
    this.stopDates?.();
    this.layout.disconnect();
    this.bannerChanges.disconnect();
    this.bannerSize.disconnect();
    document.body.style.removeProperty('--notice-space');
    clearInterval(this.watch);
    clearTimeout(this.timeout);
    document.body.classList.remove('custom-sign');
    this.reset();
  }
  async init(){
    try {
      const res = await fetch('order.json',{signal:AbortSignal.timeout(10000)});
      if(!res.ok) throw Error('Order file unavailable.');
      const data = await res.json();
      validateOrder(data);
      this.data = data;
      try {
        // Some CDNs return an HTML denial page with HTTP 200.
        const test = await fetch(cdn+'/pdfium.js',{signal:AbortSignal.timeout(4000)});
        if (!test.ok || /html/i.test(test.headers.get('content-type')||'') || /^\s*</.test(await test.text())) throw Error();
      } catch {
        this.useLocal();
      }
      this.documentPath = absolute(data.documentUrl);
      this.timeout = window.setTimeout(()=>this.failed(),18000);
    } catch(err) {
      this.failure = err instanceof Error ? err.message : 'Unable to load the order.';
    }
    this.cd.markForCheck();
  }
  private useLocal(){
    this.local = true;
    this.resource = absolute('pdfium');
  }
  failed(){
    clearTimeout(this.timeout);
    if(this.sample && this.loading && !this.local && this.data){
      this.documentPath = '';
      this.cd.detectChanges();
      this.useLocal();
      this.documentPath = absolute(this.data.documentUrl);
      this.timeout = window.setTimeout(()=>this.failed(),18000);
    } else this.failure = 'Unable to open the PDF. Check the file and connection.';
    this.cd.markForCheck();
  }
  retry(){ location.reload(); }
  loaded(){
    clearTimeout(this.timeout);
    if(!this.loading) this.unload();
    this.loading = false;
    requestAnimationFrame(()=>this.resizeViewer());
    this.snapshot();
  }
  unload(){
    this.releaseCalendars(true);
    if(this.dateTarget) this.calendarDialog.hide();
    this.dateMessage = '';
    if(!this.loading) this.sample = false;
    this.reset();
    this.fields = [];
    this.previous = '';
  }
  // EJ2 can leave retrieveFormFields() stale after Undo and Redo.
  // Read mounted controls for the sample, retaining the model for unmounted pages.
  private snapshotField(field:FormFieldModel): Widget {
    const {id,name,type,value,isSelected,isChecked}=field;
    const element=id ? document.getElementById(id) : null;
    if(element instanceof HTMLInputElement && (name==='buyerDate' || name==='managerDate')){
      this.attachCalendar(element);
    }
    const widget:Widget={id,name,type,value,isSelected,isChecked};
    if(element instanceof HTMLInputElement && element.type==='radio'){
      widget.isSelected=element.checked;
    } else if(type==='SignatureField'){
      if(element?.classList.contains('e-pdfviewer-signatureformfields')) widget.value='';
      // Redo marks the wrapper instead of the inner field in this release.
      const indicator=element?.nextElementSibling as HTMLElement | null;
      if(element?.closest('.e-pdfviewer-signatureformfields-signature') &&
         indicator?.style.visibility!=='visible') widget.value='signed';
    } else if(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement){
      widget.value=element.value;
    }
    return widget;
  }
  // Include native toolbar operations (undo, redo and designer changes).
  private snapshot(){
    if(!this.sample || this.loading || !this.viewer) return;
    this.releaseCalendars();
    const next = this.viewer.retrieveFormFields().map(field=>this.snapshotField(field));
    const serialized = JSON.stringify(next);
    if(this.previous !== serialized){
      this.fields = next;
      this.previous = serialized;
      this.cd.markForCheck();
    }
  }
  toggle(on:boolean){
    this.reset();
    this.custom = on;
    document.body.classList.toggle('custom-sign',on);
  }
  private empty(id?:string){
    const matches = this.viewer?.retrieveFormFields().filter(f=>f.id===id) || [];
    const field = matches[0];
    return id && matches.length===1 && field.type==='SignatureField' && !(this.sample ? this.snapshotField(field).value : field.value) && !field.isReadOnly ? field : undefined;
  }
  clicked(event:any){
    const field:FormFieldModel = event.field;
    if(field?.type!=='SignatureField') return;
    const target = this.empty(field.id);
    if((!this.sample && field.value) || !target) { event.cancel = true; return; }
    if(!this.custom) return;
    event.cancel = true;
    if(this.selected) return;
    this.selected = target;
    this.dialog.show();
  }
  focusUrl(event: {preventFocus?: boolean}){
    // Override the dialog's first-button default without changing Tab order.
    event.preventFocus = true;
    document.getElementById('signatureUrl')?.focus();
  }
  dialogClosed(event: {preventFocus?: boolean}){
    event.preventFocus = true;
    const id = this.selected?.id;
    this.selected = undefined;
    this.change('');
    if(id){
      // The PDF field ID belongs to a drawing element inside the tab stop.
      const field = document.getElementById(id);
      const origin = field?.closest<HTMLElement>('[tabindex]:not([tabindex="-1"])') ?? field;
      origin?.focus();
    }
  }
  change(value:string){
    this.preview.invalidate();
    this.ready = this.error = false;
    this.message = '';
    this.url = value;
    this.canvas()?.getContext('2d')?.clearRect(0,0,300,200);
  }
  get sampleImage(){
    return this.sample && this.data ? sampleImageFor(this.data, this.selected?.name) : undefined;
  }
  sampleUrl(){
    const path = this.sampleImage;
    if(!path) return;
    this.url = absolute(path);
    this.fetchSignature();
  }
  problem(message:string){
    this.error = true;
    this.ready = false;
    this.message = message;
    this.cd.markForCheck();
  }
  fetchSignature(){
    this.change(this.url);
    try {
      const url = parseUrl(this.url);
      this.message = 'Loading image…';
      this.preview.load(url,image=>{
        try {
          this.canvas().getContext('2d')!.drawImage(image,...fit(image.naturalWidth,image.naturalHeight));
          this.ready = true;
          this.message = 'Signature ready to save.';
          this.cd.markForCheck();
        } catch { this.problem('Cannot preview this image. Try a different file.'); }
      },()=>this.problem('Could not load the image. Check the URL and whether the server allows cross-origin access.'));
    } catch (err) { this.problem((err as Error).message); }
  }
  save(){
    if(!this.ready || !this.selected || !this.viewer) return;
    this.ready = false;
    const field = this.empty(this.selected.id);
    if(!field) return this.problem('The selected field is no longer available.');
    try {
      const value = this.canvas().toDataURL('image/png');
      this.viewer.updateFormFieldsValue({...field,signatureType:'Image',value});
      this.close();
    } catch { this.problem('Could not apply the signature. Check the field and try again.'); }
  }
  close(){ this.dialog.hide(); }
  reset(){
    // Teardown and document changes must not focus an obsolete field.
    const open = !!this.selected;
    this.selected = undefined;
    this.change('');
    if(open) this.dialog.hide();
  }
}

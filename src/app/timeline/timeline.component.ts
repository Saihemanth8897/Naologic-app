import {
  Component,
  OnInit,
  signal,
  computed,
  ViewChild,
  ElementRef,
  inject,
  ChangeDetectionStrategy,
  HostListener,
  AfterViewInit
} from '@angular/core';
import { NgbDateStruct } from '@ng-bootstrap/ng-bootstrap';
import { TimelineDataService } from '../timeline-data.service';
import {
  TimelineScale,
  TimelineUnit,
  TimelineGroup,
  WorkOrderDocument,
  WorkOrderStatus
} from '../timeline.models';
import { WorkOrderPanelComponent, PanelFormData, PanelSaveEvent } from './work-order-panel/work-order-panel.component';

@Component({
  selector: 'app-timeline',
  standalone: true,
  imports: [WorkOrderPanelComponent],
  templateUrl: './timeline.component.html',
  styleUrls: ['./timeline.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimelineComponent implements OnInit, AfterViewInit {
  private readonly dataService = inject(TimelineDataService);

  readonly currentScale = signal<TimelineScale>('day');
  readonly hoveredRow = signal<string | null>(null);
  readonly openMenuId = signal<string | null>(null);
  readonly panelOpen = signal(false);
  readonly panelMode = signal<'create' | 'edit'>('create');
  readonly editingOrderId = signal<string | null>(null);
  readonly selectedWorkCenterId = signal<string | null>(null);

  readonly timescaleMenuOpen = signal(false);
  readonly searchQuery = signal('');
  readonly statusFilter = signal<WorkOrderStatus | 'all'>('all');
  readonly periodOffset = signal(0);


  readonly workCenters = this.dataService.workCenters;
  readonly workOrders = this.dataService.workOrders;

  readonly filteredWorkCenters = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const sf = this.statusFilter();
    let wcs = this.workCenters();

    if (q) {
      const orderByCenterId = new Map<string, WorkOrderDocument[]>();
      for (const wo of this.workOrders()) {
        const list = orderByCenterId.get(wo.data.workCenterId) ?? [];
        list.push(wo);
        orderByCenterId.set(wo.data.workCenterId, list);
      }
      wcs = wcs.filter((wc) => {
        if (wc.data.name.toLowerCase().includes(q)) return true;
        const orders = orderByCenterId.get(wc.docId) ?? [];
        return orders.some((wo) => wo.data.name.toLowerCase().includes(q));
      });
    }

    if (sf !== 'all') {
      const idsWithStatus = new Set(
        this.workOrders()
          .filter((wo) => wo.data.status === sf)
          .map((wo) => wo.data.workCenterId),
      );
      wcs = wcs.filter((wc) => idsWithStatus.has(wc.docId));
    }
    return wcs;
  });

  readonly ordersByCenter = computed(() => {
    const map = new Map<string, WorkOrderDocument[]>();
    const sf = this.statusFilter();
    for (const wo of this.workOrders()) {
      if (sf !== 'all' && wo.data.status !== sf) continue;
      const list = map.get(wo.data.workCenterId) ?? [];
      list.push(wo);
      map.set(wo.data.workCenterId, list);
    }
    return map;
  });

  readonly totalOrders = computed(() => this.workOrders().length);

  readonly panelFormData = signal<PanelFormData | null>(null);

  readonly scaleOptions: { value: TimelineScale; label: string }[] = [
    { value: 'hour', label: 'Hour' },
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
  ];

  readonly filterOptions: { value: WorkOrderStatus | 'all'; label: string }[] =
    [
      { value: 'all', label: 'All Statuses' },
      { value: 'open', label: 'Open' },
      { value: 'in-progress', label: 'In Progress' },
      { value: 'complete', label: 'Complete' },
      { value: 'blocked', label: 'Blocked' },
    ];

  readonly hoverTooltip = signal<{ visible: boolean; x: number; y: number }>({
    visible: false,
    x: 0,
    y: 0,
  });


  readonly rangeStart = computed(() =>
    this._rangeStart(this.currentScale(), this.periodOffset()),
  );
  readonly rangeEnd = computed(() =>
    this._rangeEnd(this.currentScale(), this.periodOffset()),
  );

  readonly columns = computed(() =>
    this._generateColumns(
      this.currentScale(),
      this.rangeStart(),
      this.rangeEnd(),
    ),
  );

  readonly columnGroups = computed(() =>
    this._generateGroups(this.currentScale(), this.columns()),
  );

  readonly columnWidth = computed((): number => {
    switch (this.currentScale()) {
      case 'hour':
        return 48;
      case 'day':
        return 48;
      case 'week':
        return 110;
      case 'month':
        return 140;
    }
  });

  readonly totalWidth = computed(
    () => this.columns().length * this.columnWidth(),
  );

  readonly dayWidth = computed(() => {
    const totalDays = this._daysBetween(this.rangeStart(), this.rangeEnd());
    return totalDays > 0 ? this.totalWidth() / totalDays : 1;
  });

  readonly todayPos = computed(
    () => this._daysBetween(this.rangeStart(), this._today()) * this.dayWidth(),
  );

  readonly periodLabel = computed(() => {
    const s = this.rangeStart();
    const e = this.rangeEnd();
    const opts: Intl.DateTimeFormatOptions = {
      month: 'short',
      year: 'numeric',
    };
    return `${s.toLocaleDateString('en-US', opts)} – ${e.toLocaleDateString('en-US', opts)}`;
  });

  @ViewChild('timelineScroll') timelineScroll!: ElementRef<HTMLDivElement>;


  ngOnInit(): void {}

  ngAfterViewInit(): void {
    setTimeout(() => this.scrollToToday(), 120);
  }


  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.panelOpen()) {
      this.closePanel();
      return;
    }
    if (this.timescaleMenuOpen()) {
      this.timescaleMenuOpen.set(false);
      return;
    }
    if (this.openMenuId()) {
      this.openMenuId.set(null);
    }
  }

  @HostListener('document:click')
  onDocClick(): void {
    if (this.timescaleMenuOpen()) this.timescaleMenuOpen.set(false);
    if (this.openMenuId()) this.openMenuId.set(null);
  }


  setScale(scale: TimelineScale): void {
    this.currentScale.set(scale);
    this.timescaleMenuOpen.set(false);
    this.periodOffset.set(0);
    setTimeout(() => this.scrollToToday(), 60);
  }

  toggleTimescaleDropdown(event: MouseEvent): void {
    event.stopPropagation();
    this.timescaleMenuOpen.update((v) => !v);
  }

  scaleLabel(): string {
    switch (this.currentScale()) {
      case 'hour':
        return 'Hour';
      case 'day':
        return 'Day';
      case 'week':
        return 'Week';
      case 'month':
        return 'Month';
    }
  }


  prevPeriod(): void {
    this.periodOffset.update((v) => v - 1);
  }

  nextPeriod(): void {
    this.periodOffset.update((v) => v + 1);
  }

  goToday(): void {
    this.periodOffset.set(0);
    setTimeout(() => this.scrollToToday(), 60);
  }


  onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  setStatusFilter(value: WorkOrderStatus | 'all'): void {
    this.statusFilter.set(value);
  }


  isCurrentPeriod(col: TimelineUnit): boolean {
    const t = this._today();
    return t >= col.startDate && t < col.endDate;
  }

  currentPeriodLabel(): string {
    switch (this.currentScale()) {
      case 'hour':
        return 'Now';
      case 'day':
        return 'Today';
      case 'week':
        return 'This week';
      case 'month':
        return 'This month';
    }
  }

  isWeekend(col: TimelineUnit): boolean {
    if (this.currentScale() !== 'day') return false;
    const d = col.startDate.getDay();
    return d === 0 || d === 6;
  }


  getBarLeft(wo: WorkOrderDocument): number {
    const start = new Date(wo.data.startDate);
    start.setHours(0, 0, 0, 0);
    const raw = this._daysBetween(this.rangeStart(), start) * this.dayWidth();
    return Math.max(raw, 0);
  }

  getBarWidth(wo: WorkOrderDocument): number {
    const s = new Date(wo.data.startDate);
    const e = new Date(wo.data.endDate);
    s.setHours(0, 0, 0, 0);
    e.setHours(0, 0, 0, 0);
    const rangeStart = this.rangeStart();
    const rangeEnd = this.rangeEnd();
    const dw = this.dayWidth();

    const visStart = s < rangeStart ? rangeStart : s;
    const visEnd = e > rangeEnd ? rangeEnd : e;
    const days = this._daysBetween(visStart, visEnd);
    return Math.max(days * dw, 120);
  }

  statusLabel(s: WorkOrderStatus): string {
    const map: Record<WorkOrderStatus, string> = {
      open: 'Open',
      'in-progress': 'In Progress',
      complete: 'Complete',
      blocked: 'Blocked',
    };
    return map[s];
  }


  onRowClick(event: MouseEvent, workCenterId: string): void {
    if ((event.target as HTMLElement).closest('.wo-bar')) return;
    const scrollEl = this.timelineScroll.nativeElement;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const clickX = event.clientX - rect.left + scrollEl.scrollLeft;
    this.hoverTooltip.set({ visible: false, x: 0, y: 0 });
    this.openCreatePanel(workCenterId, this._pxToDate(clickX));
  }

  onRowMouseMove(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('.wo-bar')) {
      this.hoverTooltip.set({ visible: false, x: 0, y: 0 });
      return;
    }
    this.hoverTooltip.set({
      visible: true,
      x: event.clientX,
      y: event.clientY,
    });
  }

  onRowMouseLeave(): void {
    this.hoverTooltip.set({ visible: false, x: 0, y: 0 });
  }


  openCreatePanel(wcId: string, startDate: Date): void {
    this.panelMode.set('create');
    this.editingOrderId.set(null);
    this.selectedWorkCenterId.set(wcId);

    const wc = this.workCenters().find(w => w.docId === wcId);
    const wcName = wc ? wc.data.name : '';

    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 7);

    this.panelFormData.set({
      name: wcName,
      status: 'open',
      startDate: this._dateToNgb(startDate),
      endDate: this._dateToNgb(endDate),
    });
    this.panelOpen.set(true);
    this.openMenuId.set(null);
  }

  editOrder(wo: WorkOrderDocument): void {
    this.panelMode.set('edit');
    this.editingOrderId.set(wo.docId);
    this.selectedWorkCenterId.set(wo.data.workCenterId);

    this.panelFormData.set({
      name: wo.data.name,
      status: wo.data.status,
      startDate: this._isoToNgb(wo.data.startDate),
      endDate: this._isoToNgb(wo.data.endDate),
    });
    this.panelOpen.set(true);
    this.openMenuId.set(null);
  }

  deleteOrder(docId: string): void {
    this.dataService.deleteWorkOrder(docId);
    this.openMenuId.set(null);
  }

  closePanel(): void {
    this.panelOpen.set(false);
  }

  toggleOrderMenu(event: MouseEvent, docId: string): void {
    event.stopPropagation();
    this.openMenuId.update((cur) => (cur === docId ? null : docId));
  }


  onPanelSave(event: PanelSaveEvent): void {
    const data = {
      name: event.name,
      status: event.status,
      startDate: event.startDate,
      endDate: event.endDate,
      workCenterId: event.workCenterId,
    };

    if (this.panelMode() === 'create') {
      this.dataService.createWorkOrder(data);
    } else {
      this.dataService.updateWorkOrder(this.editingOrderId()!, data);
    }
    this.closePanel();
  }


  scrollToToday(): void {
    if (!this.timelineScroll) return;
    const el = this.timelineScroll.nativeElement;
    el.scrollLeft = Math.max(0, this.todayPos() - el.clientWidth / 3);
  }


  private _today(): Date {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  private _rangeStart(scale: TimelineScale, offset: number): Date {
    const t = this._today();
    let base: Date;
    switch (scale) {
      case 'hour':
        base = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 3 + offset * 7);
        break;
      case 'day':
        base = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 30 + offset * 90);
        break;
      case 'week':
        base = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 56 + offset * 56);
        break;
      case 'month':
        base = new Date(t.getFullYear(), t.getMonth() - 6 + offset * 6, 1);
        break;
    }
    const earliest = this._earliestOrderDate();
    if (earliest && earliest < base) {
      base = new Date(earliest.getFullYear(), earliest.getMonth(), earliest.getDate() - 7);
    }
    return base;
  }

  private _rangeEnd(scale: TimelineScale, offset: number): Date {
    const t = this._today();
    let base: Date;
    switch (scale) {
      case 'hour':
        base = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 4 + offset * 7);
        break;
      case 'day':
        base = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 60 + offset * 90);
        break;
      case 'week':
        base = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 56 + offset * 56);
        break;
      case 'month':
        base = new Date(t.getFullYear(), t.getMonth() + 7 + offset * 6, 0);
        break;
    }
    const latest = this._latestOrderDate();
    if (latest && latest > base) {
      base = new Date(latest.getFullYear(), latest.getMonth(), latest.getDate() + 14);
    }
    return base;
  }

  private _earliestOrderDate(): Date | null {
    const orders = this.workOrders();
    if (!orders.length) return null;
    let min = new Date(orders[0].data.startDate);
    for (const wo of orders) {
      const d = new Date(wo.data.startDate);
      if (d < min) min = d;
    }
    min.setHours(0, 0, 0, 0);
    return min;
  }

  private _latestOrderDate(): Date | null {
    const orders = this.workOrders();
    if (!orders.length) return null;
    let max = new Date(orders[0].data.endDate);
    for (const wo of orders) {
      const d = new Date(wo.data.endDate);
      if (d > max) max = d;
    }
    max.setHours(0, 0, 0, 0);
    return max;
  }

  private _generateColumns(
    scale: TimelineScale,
    start: Date,
    end: Date,
  ): TimelineUnit[] {
    const cols: TimelineUnit[] = [];

    switch (scale) {
      case 'hour': {
        const cur = new Date(start);
        while (cur <= end) {
          const h = new Date(cur);
          const hEnd = new Date(cur);
          hEnd.setHours(hEnd.getHours() + 1);
          const hh = String(h.getHours()).padStart(2, '0');
          cols.push({
            key: `${h.toISOString().split('T')[0]}-${hh}`,
            label:
              h.getHours() === 0
                ? h.toLocaleDateString('en-US', { day: 'numeric' })
                : `${hh}:00`,
            startDate: new Date(h),
            endDate: hEnd,
          });
          cur.setHours(cur.getHours() + 1);
        }
        break;
      }
      case 'day': {
        const cur = new Date(start);
        while (cur <= end) {
          const d = new Date(cur);
          cols.push({
            key: d.toISOString().split('T')[0],
            label: `${d.getDate()}`,
            startDate: new Date(d),
            endDate: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1),
          });
          cur.setDate(cur.getDate() + 1);
        }
        break;
      }
      case 'week': {
        const cur = new Date(start);
        const dow = cur.getDay();
        cur.setDate(cur.getDate() - ((dow + 6) % 7));
        while (cur <= end) {
          const ws = new Date(cur);
          const we = new Date(cur);
          we.setDate(we.getDate() + 7);
          cols.push({
            key: `W-${ws.toISOString().split('T')[0]}`,
            label: `${ws.getDate()} – ${we.getDate() - 1}`,
            startDate: ws,
            endDate: we,
          });
          cur.setDate(cur.getDate() + 7);
        }
        break;
      }
      case 'month': {
        const cur = new Date(start.getFullYear(), start.getMonth(), 1);
        while (cur <= end) {
          const ms = new Date(cur);
          cols.push({
            key: `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}`,
            label: cur.toLocaleDateString('en-US', {
              month: 'short',
              year: 'numeric',
            }),
            startDate: ms,
            endDate: new Date(cur.getFullYear(), cur.getMonth() + 1, 1),
          });
          cur.setMonth(cur.getMonth() + 1);
        }
        break;
      }
    }
    return cols;
  }

  private _generateGroups(
    scale: TimelineScale,
    cols: TimelineUnit[],
  ): TimelineGroup[] {
    if (scale === 'month') {
      return cols.map((c) => ({ label: c.label, span: 1 }));
    }

    const groups: TimelineGroup[] = [];
    let currentLabel = '';
    let currentSpan = 0;

    for (const col of cols) {
      let label: string;
      if (scale === 'hour') {
        label = col.startDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
      } else if (scale === 'day') {
        label = col.startDate.toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
        });
      } else {
        label = col.startDate.toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
        });
      }

      if (label === currentLabel) {
        currentSpan++;
      } else {
        if (currentLabel) {
          groups.push({ label: currentLabel, span: currentSpan });
        }
        currentLabel = label;
        currentSpan = 1;
      }
    }
    if (currentLabel) {
      groups.push({ label: currentLabel, span: currentSpan });
    }
    return groups;
  }

  private _pxToDate(px: number): Date {
    const daysOff = px / this.dayWidth();
    const result = new Date(this.rangeStart());
    result.setDate(result.getDate() + Math.floor(daysOff));
    return result;
  }

  private _dateToNgb(d: Date): NgbDateStruct {
    return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
  }

  private _isoToNgb(iso: string): NgbDateStruct {
    const [y, m, d] = iso.split('-').map(Number);
    return { year: y, month: m, day: d };
  }

  private _daysBetween(a: Date, b: Date): number {
    return (b.getTime() - a.getTime()) / 86_400_000;
  }
}

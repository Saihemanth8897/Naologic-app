import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { NgbDatepickerModule, NgbDateStruct } from '@ng-bootstrap/ng-bootstrap';
import { WorkOrderDocument, WorkOrderStatus } from '../../timeline.models';

export interface PanelFormData {
  name: string;
  status: string;
  startDate: NgbDateStruct | null;
  endDate: NgbDateStruct | null;
}

export interface PanelSaveEvent {
  name: string;
  status: WorkOrderStatus;
  startDate: string;
  endDate: string;
  workCenterId: string;
}

@Component({
  selector: 'app-work-order-panel',
  standalone: true,
  imports: [ReactiveFormsModule, NgSelectModule, NgbDatepickerModule],
  templateUrl: './work-order-panel.component.html',
  styleUrls: ['./work-order-panel.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkOrderPanelComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  @Input() open = false;
  @Input() mode: 'create' | 'edit' = 'create';
  @Input() formData: PanelFormData | null = null;
  @Input() workCenterId: string | null = null;
  @Input() editingOrderId: string | null = null;
  @Input() existingOrders: WorkOrderDocument[] = [];

  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<PanelSaveEvent>();

  readonly overlapError = signal(false);
  readonly dateError = signal(false);

  form!: FormGroup;

  readonly statusOptions = [
    { value: 'open', label: 'Open' },
    { value: 'in-progress', label: 'In Progress' },
    { value: 'complete', label: 'Complete' },
    { value: 'blocked', label: 'Blocked' },
  ];

  get isStartDateEmpty(): boolean {
    return !this.form?.get('startDate')?.value;
  }

  get minEndDate(): NgbDateStruct | null {
    const sd: NgbDateStruct | null = this.form?.get('startDate')?.value;
    if (!sd) return null;
    const d = new Date(sd.year, sd.month - 1, sd.day + 1);
    return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
  }

  constructor() {
    this.form = this.fb.group({
      name: ['', Validators.required],
      status: ['open', Validators.required],
      startDate: [null as NgbDateStruct | null, Validators.required],
      endDate: [null as NgbDateStruct | null, Validators.required],
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['formData'] && this.formData) {
      this.form.reset({
        name: this.formData.name,
        status: this.formData.status,
        startDate: this.formData.startDate,
        endDate: this.formData.endDate,
      });
      this.overlapError.set(false);
      this.dateError.set(false);
    }
  }

  closePanel(): void {
    this.overlapError.set(false);
    this.dateError.set(false);
    this.closed.emit();
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    this.overlapError.set(false);
    this.dateError.set(false);
    if (this.form.invalid) return;

    const { name, status, startDate, endDate } = this.form.value;
    const isoStart = this._ngbToIso(startDate);
    const isoEnd = this._ngbToIso(endDate);

    if (isoEnd <= isoStart) {
      this.dateError.set(true);
      return;
    }

    const wcId = this.workCenterId!;
    if (this._hasOverlap(wcId, isoStart, isoEnd, this.editingOrderId)) {
      this.overlapError.set(true);
      return;
    }

    this.saved.emit({
      name,
      status,
      startDate: isoStart,
      endDate: isoEnd,
      workCenterId: wcId,
    });
  }

  private _hasOverlap(
    wcId: string,
    start: string,
    end: string,
    excludeId: string | null,
  ): boolean {
    const newStart = new Date(start).getTime();
    const newEnd = new Date(end).getTime();
    return this.existingOrders
      .filter((wo) => wo.data.workCenterId === wcId && wo.docId !== excludeId)
      .some((wo) => {
        const woS = new Date(wo.data.startDate).getTime();
        const woE = new Date(wo.data.endDate).getTime();
        return newStart < woE && newEnd > woS;
      });
  }

  private _ngbToIso(d: NgbDateStruct): string {
    return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
  }
}

import { Injectable, signal } from '@angular/core';
import { WorkCenterDocument, WorkOrderDocument } from './timeline.models';

const STORAGE_KEY = 'naologic-work-orders';

const SAMPLE_WORK_CENTERS: WorkCenterDocument[] = [
  { docId: 'wc-genesis', docType: 'workCenter', data: { name: 'Genesis Hardware' } },
  { docId: 'wc-rodriques', docType: 'workCenter', data: { name: 'Rodriques Electrics' } },
  { docId: 'wc-konsulting', docType: 'workCenter', data: { name: 'Konsulting Inc' } },
  { docId: 'wc-mcmarrow', docType: 'workCenter', data: { name: 'McMarrow Distribution' } },
  { docId: 'wc-spartan', docType: 'workCenter', data: { name: 'Spartan Manufacturing' } }
];

const SAMPLE_WORK_ORDERS: WorkOrderDocument[] = [
  {
    docId: 'wo-1001',
    docType: 'workOrder',
    data: {
      name: 'Centrix Ltd',
      workCenterId: 'wc-genesis',
      status: 'complete',
      startDate: '2026-02-15',
      endDate: '2026-03-08'
    }
  },
  {
    docId: 'wo-1002',
    docType: 'workOrder',
    data: {
      name: 'Rodriques Electrics',
      workCenterId: 'wc-rodriques',
      status: 'in-progress',
      startDate: '2026-03-01',
      endDate: '2026-03-18'
    }
  },
  {
    docId: 'wo-1003',
    docType: 'workOrder',
    data: {
      name: 'Konsulting Inc',
      workCenterId: 'wc-konsulting',
      status: 'in-progress',
      startDate: '2026-03-02',
      endDate: '2026-03-14'
    }
  },
  {
    docId: 'wo-1004',
    docType: 'workOrder',
    data: {
      name: 'Compleks Systems',
      workCenterId: 'wc-konsulting',
      status: 'in-progress',
      startDate: '2026-03-16',
      endDate: '2026-03-28'
    }
  },
  {
    docId: 'wo-1005',
    docType: 'workOrder',
    data: {
      name: 'McMarrow Distribution',
      workCenterId: 'wc-mcmarrow',
      status: 'blocked',
      startDate: '2026-03-04',
      endDate: '2026-03-22'
    }
  },
  {
    docId: 'wo-1006',
    docType: 'workOrder',
    data: {
      name: 'Spartan Manufacturing',
      workCenterId: 'wc-spartan',
      status: 'open',
      startDate: '2026-03-10',
      endDate: '2026-03-19'
    }
  },
  {
    docId: 'wo-1007',
    docType: 'workOrder',
    data: {
      name: 'Nordic Fasteners',
      workCenterId: 'wc-spartan',
      status: 'open',
      startDate: '2026-03-22',
      endDate: '2026-03-30'
    }
  },
  {
    docId: 'wo-1008',
    docType: 'workOrder',
    data: {
      name: 'Apex Components',
      workCenterId: 'wc-genesis',
      status: 'in-progress',
      startDate: '2026-03-12',
      endDate: '2026-03-24'
    }
  },
  {
    docId: 'wo-1009',
    docType: 'workOrder',
    data: {
      name: 'Cobalt Robotics',
      workCenterId: 'wc-rodriques',
      status: 'complete',
      startDate: '2026-02-10',
      endDate: '2026-02-19'
    }
  }
];

@Injectable({
  providedIn: 'root'
})
export class TimelineDataService {
  readonly workCenters = signal<WorkCenterDocument[]>(SAMPLE_WORK_CENTERS);
  readonly workOrders = signal<WorkOrderDocument[]>(this.loadWorkOrders());

  createWorkOrder(data: WorkOrderDocument['data']): void {
    const newOrder: WorkOrderDocument = {
      docId: crypto.randomUUID(),
      docType: 'workOrder',
      data
    };
    const updated = [...this.workOrders(), newOrder];
    this.workOrders.set(updated);
    this.persistWorkOrders(updated);
  }

  updateWorkOrder(docId: string, data: WorkOrderDocument['data']): void {
    const updated = this.workOrders().map((item) =>
      item.docId === docId ? { ...item, data } : item
    );
    this.workOrders.set(updated);
    this.persistWorkOrders(updated);
  }

  deleteWorkOrder(docId: string): void {
    const updated = this.workOrders().filter((item) => item.docId !== docId);
    this.workOrders.set(updated);
    this.persistWorkOrders(updated);
  }

  private loadWorkOrders(): WorkOrderDocument[] {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (!cached) {
      return SAMPLE_WORK_ORDERS;
    }

    try {
      const parsed = JSON.parse(cached) as WorkOrderDocument[];
      return parsed.length ? parsed : SAMPLE_WORK_ORDERS;
    } catch {
      return SAMPLE_WORK_ORDERS;
    }
  }

  private persistWorkOrders(workOrders: WorkOrderDocument[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workOrders));
  }
}
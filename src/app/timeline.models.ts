export type WorkOrderStatus = 'open' | 'in-progress' | 'complete' | 'blocked';

export interface WorkCenterDocument {
  docId: string;
  docType: 'workCenter';
  data: {
    name: string;
  };
}

export interface WorkOrderDocument {
  docId: string;
  docType: 'workOrder';
  data: {
    name: string;
    workCenterId: string;
    status: WorkOrderStatus;
    startDate: string;
    endDate: string;
  };
}

export type TimelineScale = 'hour' | 'day' | 'week' | 'month';

export interface TimelineUnit {
  key: string;
  label: string;
  startDate: Date;
  endDate: Date;
}

/** Group header for the top tier (e.g. "Mar 2026") */
export interface TimelineGroup {
  label: string;
  span: number; // how many sub-columns it covers
}
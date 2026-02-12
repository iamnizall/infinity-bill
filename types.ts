
export enum PSStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  FINISHED = 'FINISHED'
}

export enum RentalType {
  PS_ONLY = 'PS_ONLY',
  PS_TV = 'PS_TV'
}

export interface PSUnit {
  id: number;
  name: string;
  status: PSStatus;
  customerName: string;
  startTime: number | null;
  finishedAt: number | null;
  durationInMinutes: number;
  remainingSeconds: number;
  totalCost: number;
  customHourlyRate?: number;
}

export interface ActiveRental {
  id: string;
  customerName: string;
  address: string; // Added address field
  type: RentalType; // PS_ONLY or PS_TV
  packageName: string; // '6 Jam', '12 Jam', etc.
  startTime: number;
  endTime: number;
  totalPrice: number;
  discount: number; // storing nominal amount (Rupiah)
  notes?: string;
}

export interface HistoryRecord {
  id: string;
  unitName: string; // "PS Unit 1" or "Rental Paket 6 Jam"
  customerName: string;
  duration: number; // in hours (approx)
  cost: number;
  timestamp: number;
  type: 'HOURLY' | 'RENTAL';
}

export interface CustomerRank {
  name: string;
  totalSpend: number;
  totalVisits: number;
  rank: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  nextTier: number;
  color: string;
}

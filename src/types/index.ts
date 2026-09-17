export type UserRole = 'ADMIN' | 'OPERATOR';

export interface User {
  id: string;
  username: string;
  full_name: string;
  role: UserRole;
  branch_id?: string;
  active: boolean;
  created_at: string;
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  total_spaces: number;
  occupied_spaces: number;
}

export type DirectionType = 'ENTRY' | 'EXIT';
export type BarrierStatus = 'OPEN' | 'CLOSED';
export type CameraStatus = 'ONLINE' | 'OFFLINE';

export interface Camera {
  id: string;
  name: string;
  branch_id: string;
  direction: DirectionType;
  ip_address: string;
  rtsp_url: string;
  status: CameraStatus;
  last_heartbeat: string;
}

export interface Barrier {
  id: string;
  name: string;
  branch_id: string;
  direction: DirectionType;
  status: BarrierStatus;
  relay_url: string;
  auto_close_sec: number;
  last_triggered_at?: string;
}

export type DiscountType = 'NONE' | 'FREE_1H' | 'FREE_3H' | 'FREE_100' | 'PERCENT';

export interface Client {
  id: string;
  full_name: string;
  phone: string;
  plate_number: string;
  discount_type: DiscountType;
  discount_value: number;
  notes: string;
  active: boolean;
  created_at: string;
}

export interface Tariff {
  id: string;
  name: string;
  branch_id?: string;
  free_minutes: number;
  hourly_price: number;
  daily_max_price: number;
  is_default: boolean;
}

export type SessionStatus = 'ACTIVE' | 'PAID' | 'COMPLETED' | 'CANCELLED';

export interface ParkingSession {
  id: string;
  session_code: string;
  branch_id: string;
  plate_number: string;
  entry_time: string;
  exit_time?: string;
  duration_min: number;
  entry_camera_id?: string;
  exit_camera_id?: string;
  entry_snapshot?: string;
  exit_snapshot?: string;
  tariff_id: string;
  tariff?: Tariff;
  client_id?: string;
  client?: Client;
  calculated_fee: number;
  discount_amount: number;
  final_fee: number;
  status: SessionStatus;
  notes?: string;
  created_at: string;
}

export type PaymentMethod = 'CASH' | 'CARD' | 'QR';

export interface Payment {
  id: string;
  session_id: string;
  amount: number;
  payment_method: PaymentMethod;
  transaction_ref?: string;
  operator_name: string;
  receipt_number: string;
  paid_at: string;
}

export interface ReceiptData {
  receipt_number: string;
  parking_name: string;
  address: string;
  plate_number: string;
  session_code: string;
  entry_time: string;
  exit_time: string;
  duration_min: number;
  calculated_fee: number;
  discount_amount: number;
  paid_amount: number;
  payment_method: PaymentMethod;
  operator_name: string;
  paid_at: string;
  qr_data: string;
}

export interface DashboardStats {
  vehicles_inside: number;
  today_revenue: number;
  total_spaces: number;
  occupied_spaces: number;
  available_spaces: number;
  today_total_vehicles: number;
  avg_duration_min: number;
  recent_activity: ParkingSession[];
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  error?: string;
}

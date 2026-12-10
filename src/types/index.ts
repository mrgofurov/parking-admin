export type UserRole = 'SUPERADMIN' | 'ADMIN' | 'OPERATOR';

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
  operator_phone?: string;
}

export type DirectionType = 'ENTRY' | 'EXIT';
export type BarrierStatus = 'OPEN' | 'CLOSED';
export type CameraStatus = 'ONLINE' | 'OFFLINE';

export type CameraSource = 'HIKVISION_ANPR' | 'CAPTURE_SERVICE';

export interface Camera {
  id: string;
  name: string;
  branch_id: string;
  direction: DirectionType;
  code: string;
  source: CameraSource;
  barrier_id?: string | null;
  ip_address: string;
  rtsp_url: string; // optional override; empty = built from IP, port, login
  rtsp_port?: number;
  stream_channel?: number; // 101 main, 102 sub-stream
  username?: string;
  has_password?: boolean;
  min_confidence: number;
  // Drawn on a live frame (LaneGeometryModal): [x, y] fractions of the frame.
  // lane_zone: plates are sent only from cars standing in it; confirm_line
  // (entry): a car that drives back instead of crossing it is "did not enter".
  lane_zone?: [number, number][] | null;
  confirm_line?: [number, number][] | null;
  status: CameraStatus;
  last_heartbeat: string;
  health?: DeviceHealth;
}

// Last online / offline check by the backend's device monitor.
export type DeviceHealthStatus = 'ONLINE' | 'OFFLINE' | 'SOFTWARE' | 'NOT_CONFIGURED';

export interface DeviceHealth {
  status: DeviceHealthStatus;
  online: boolean;
  message: string;
  ping_ms: number;
  via_agent: boolean;
  checked_at: string;
  since: string; // when status last changed
}

export interface DeviceStatusMap {
  cameras: Record<string, DeviceHealth>;
  barriers: Record<string, DeviceHealth>;
}

export type BarrierControlType = 'HIKVISION_IO' | 'HIKVISION_GATE' | 'HTTP_RELAY' | 'NONE';

export interface Barrier {
  id: string;
  name: string;
  branch_id: string;
  direction: DirectionType;
  status: BarrierStatus;
  control_type: BarrierControlType;
  relay_url: string;
  device_host: string;
  device_username: string;
  has_device_password: boolean;
  device_port?: number;
  output_id: number;
  close_output_id: number;
  close_url: string;
  auto_close_sec: number;
  // device-agent that executes this barrier's commands (null = the backend itself)
  agent_id?: string | null;
  last_triggered_at?: string;
  health?: DeviceHealth;
}

// Device-agent on a parking's local network (keeps a WebSocket to the backend).
export interface DeviceAgent {
  id: string;
  name: string;
  branch_id: string;
  version: string;
  hostname: string;
  remote_addr: string;
  last_seen_at?: string;
  online: boolean;
  created_at: string;
}

export type LaneDisplayStateName =
  | 'IDLE'
  | 'WELCOME'
  | 'PAYMENT_REQUIRED'
  | 'PAID'
  | 'FREE'
  | 'NO_SESSION'
  | 'ERROR';

export interface LaneDisplayState {
  camera_id: string;
  camera_code: string;
  branch_id: string;
  branch_name?: string;
  lane_name: string;
  direction: DirectionType;
  state: LaneDisplayStateName;
  plate_number?: string;
  entry_time?: string;
  exit_time?: string;
  duration_min?: number;
  calculated_fee?: number;
  discount_amount?: number;
  amount?: number;
  description?: string;
  qr_payload?: string;
  payment_request_id?: string;
  expires_at?: string;
  message?: string;
  qr_mode?: string;
  operator_phone?: string;
  updated_at: string;
}

export interface PaymentRequest {
  id: string;
  session_id: string;
  camera_id?: string;
  plate_number: string;
  provider: 'MUNIS' | 'MOCK';
  bill_number: string;
  amount: number;
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED' | 'FAILED';
  paid_amount: number;
  last_error: string;
  last_checked_at?: string;
  expires_at: string;
  created_at: string;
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
  // Set when the backend cancelled the session automatically (still ACTIVE
  // after STALE_SESSION_HOURS); cleared if the car is later read at an exit.
  auto_cancelled_at?: string;
  created_at: string;
}

// One camera capture (GET /captures): a plate read that reached the backend,
// or a car the camera saw but could not read. Kept 7 days.
export interface CaptureRawRead {
  text: string;
  count: number;
}

export interface CameraCapture {
  id: string;
  branch_id: string;
  camera_id: string | null;
  camera_code: string;
  direction: DirectionType | string;
  plate_number: string; // '' when unread
  read: boolean; // true = read and sent; false = car seen, plate not confirmed
  raw_reads: CaptureRawRead[] | null; // OCR texts seen on that car
  reason: string; // why not sent / held (Uzbek), may be ''
  result_message: string; // backend's answer to a read (Uzbek), may be ''
  session_id: string | null;
  image_url: string; // full frame, '/uploads/...' or ''
  plate_image_url: string; // plate crop, '/uploads/...' or ''
  source: string;
  captured_at: string | null;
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

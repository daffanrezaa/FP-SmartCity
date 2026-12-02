// Domain types shared by data, store, simulator, and UI.

export type Role = "admin" | "petugas" | "operator" | "publik";

/** The only three statuses (spec §8). */
export type Status = "ok" | "danger" | "offline";

export type District = "Genuk" | "Semarang Utara" | "Semarang Timur";
export type Kawasan = "Tambak Lorok" | "Bandarharjo" | "Tanjung Emas" | "Terboyo/Genuk";

export type IntervalMinutes = 15 | 20 | 30;

export interface Company {
  id: string; // "A".."E"
  name: string; // "PT Operator A"
}

export interface Gateway {
  id: string; // GW-01
  name: string;
  kawasan: Kawasan;
  lon: number;
  lat: number;
}

interface PointBase {
  id: string;
  kawasan: Kawasan;
  district: District;
  /** Illustrative coordinates (EPSG:4326). */
  lon: number;
  lat: number;
}

export interface Well extends PointBase {
  kind: "well";
  companyId: string;
  /** false = no sensor, data comes from manual input only. */
  hasSensor: boolean;
  gatewayId?: string;
  /** Typical pumping rate used by the synthetic generator (m³/jam). */
  baseDebit: number;
}

export interface RobSensor extends PointBase {
  kind: "rob";
  gatewayId: string;
  /** Mean water level offset used by the synthetic generator (cm). */
  baseLevel: number;
}

export type MonitoringPoint = Well | RobSensor;

export type AreaCategory = "rob" | "subsidence";

export interface AreaProps {
  id: string;
  name: string;
  category: AreaCategory;
  kawasan?: Kawasan;
  district: District;
  /** Source agency label (import). */
  source: string;
  /** Optional class from the imported dataset (subsidence). */
  rateClass?: string;
}

export interface AreaFeature {
  type: "Feature";
  properties: AreaProps;
  geometry: { type: "Polygon"; coordinates: number[][][] } | { type: "MultiPolygon"; coordinates: number[][][][] };
}

export interface AreaCollection {
  type: "FeatureCollection";
  features: AreaFeature[];
}

/** Illustrative imported series for an area panel. */
export interface SubsidencePoint {
  month: string; // yyyy-MM
  cumulativeCm: number;
}
export interface TidePoint {
  t: number; // epoch ms
  levelCm: number;
}

export type DataSource = "sensor" | "manual" | "resent";

/** One telemetry reading that reached the platform (F5 stored). */
export interface Reading {
  pointId: string;
  measuredAt: number;
  receivedAt: number;
  /** Well: debit m³/jam. Rob: level cm. */
  value: number;
  /** Well only: volume accumulated today (m³) at measure time. */
  todayVolume?: number;
  battery: number;
  rssi: number;
  snr: number;
  source: DataSource;
}

export interface ManualEntry {
  id: string;
  wellId: string;
  /** yyyy-MM-dd (WIB). */
  date: string;
  /** HH.mm reading time. */
  time: string;
  volume: number;
  note: string;
  officer: string;
  createdAt: number;
}

export type AlarmType = "threshold" | "offline";
export type AlarmStatus = "active" | "acknowledged" | "resolved";

export interface Alarm {
  id: string; // ALM-0001
  pointId: string;
  type: AlarmType;
  status: AlarmStatus;
  startedAt: number;
  value?: number;
  threshold?: number;
  /** For offline alarms: last data time. */
  lastSeenAt?: number;
  acknowledgedAt?: number;
  acknowledgedBy?: string;
  resolvedAt?: number;
}

/** F6 notification preview entry (not actually sent). */
export interface NotificationEntry {
  id: string;
  alarmId: string;
  createdAt: number;
  channels: ("telegram" | "email")[];
}

export type ReportStatus = "pending" | "verified" | "rejected";

export interface CitizenReport {
  id: string; // LP-yymmdd-nnn
  submittedAt: number;
  occurredAt: number;
  lon: number;
  lat: number;
  kawasan?: Kawasan;
  description: string;
  /** Data URL, optional. */
  photo?: string;
  status: ReportStatus;
  reviewedAt?: number;
  reviewedBy?: string;
  note?: string;
}

export type DownlinkStatus = "queued" | "sent" | "failed";

export interface Downlink {
  nodeId: string;
  interval: IntervalMinutes;
  status: DownlinkStatus;
  requestedAt: number;
  doneAt?: number;
}

export interface ImportRecord {
  id: string;
  at: number;
  kind: "area-rob" | "area-subsidence" | "tide-csv";
  agency: string;
  dataDate: string;
  count: number;
  fileName: string;
}

export interface DemoUser {
  id: string;
  name: string;
  role: Exclude<Role, "publik">;
  organization: string;
  email: string;
  active: boolean;
  companyId?: string;
}

export interface Session {
  role: Role;
  userName: string;
  companyId?: string;
}

/** Runtime state of a sensor node, owned by the simulator. */
export interface NodeRuntime {
  /** Last successful uplink stored on the platform. */
  lastSeenAt: number;
  /** Base ticks since last successful uplink. */
  ticksSinceSeen: number;
  /** Base ticks until next scheduled measurement. */
  ticksToNext: number;
  battery: number;
  /** Scenario (b): node stopped sending. */
  stopped: boolean;
  /** Scenario (c): remaining failed uplink attempts. */
  failRemaining: number;
  /** Store-and-forward buffer (readings measured but not delivered). */
  queue: Reading[];
}

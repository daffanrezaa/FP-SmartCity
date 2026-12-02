// Registered wells, rob sensors, gateways, companies — illustrative data (spec §5).
import type { Company, District, Gateway, IntervalMinutes, Kawasan, RobSensor, Well } from "../types";

export const KAWASAN_DISTRICT: Record<Kawasan, District> = {
  "Tambak Lorok": "Semarang Utara",
  Bandarharjo: "Semarang Utara",
  "Tanjung Emas": "Semarang Utara",
  "Terboyo/Genuk": "Genuk",
};

export const KAWASAN_LIST: Kawasan[] = ["Tambak Lorok", "Bandarharjo", "Tanjung Emas", "Terboyo/Genuk"];
export const DISTRICT_LIST: District[] = ["Genuk", "Semarang Utara", "Semarang Timur"];

export const COMPANIES: Company[] = ["A", "B", "C", "D", "E"].map((id) => ({ id, name: `PT Operator ${id}` }));

export const GATEWAYS: Gateway[] = [
  { id: "GW-01", name: "Gateway Tanjung Emas", kawasan: "Tanjung Emas", lon: 110.4235, lat: -6.9445 },
  { id: "GW-02", name: "Gateway Bandarharjo", kawasan: "Bandarharjo", lon: 110.4275, lat: -6.9555 },
  { id: "GW-03", name: "Gateway Terboyo", kawasan: "Terboyo/Genuk", lon: 110.4625, lat: -6.9545 },
  { id: "GW-04", name: "Gateway Genuk", kawasan: "Terboyo/Genuk", lon: 110.4745, lat: -6.9640 },
];

const well = (
  id: string,
  companyId: string,
  kawasan: Kawasan,
  lon: number,
  lat: number,
  baseDebit: number,
  gatewayId?: string,
): Well => ({
  kind: "well",
  id,
  companyId,
  kawasan,
  district: KAWASAN_DISTRICT[kawasan],
  lon,
  lat,
  baseDebit,
  hasSensor: Boolean(gatewayId),
  gatewayId,
});

export const WELLS: Well[] = [
  well("SMR-01", "A", "Tanjung Emas", 110.4188, -6.9438, 38, "GW-01"),
  well("SMR-02", "A", "Tanjung Emas", 110.4252, -6.9421, 28, "GW-01"),
  well("SMR-03", "B", "Bandarharjo", 110.4171, -6.9561, 36, "GW-02"),
  well("SMR-04", "B", "Bandarharjo", 110.4214, -6.9590, 49, "GW-02"),
  well("SMR-05", "C", "Terboyo/Genuk", 110.4592, -6.9528, 41, "GW-03"),
  well("SMR-06", "C", "Terboyo/Genuk", 110.4648, -6.9571, 50, "GW-03"),
  well("SMR-07", "C", "Terboyo/Genuk", 110.4683, -6.9519, 55, "GW-03"),
  well("SMR-08", "D", "Terboyo/Genuk", 110.4712, -6.9602, 31, "GW-04"),
  well("SMR-09", "B", "Tambak Lorok", 110.4402, -6.9512, 26, "GW-02"),
  well("SMR-10", "D", "Terboyo/Genuk", 110.4769, -6.9655, 42, "GW-04"),
  well("SMR-11", "D", "Terboyo/Genuk", 110.4581, -6.9612, 22),
  well("SMR-12", "E", "Tanjung Emas", 110.4287, -6.9468, 18),
];

const rob = (id: string, kawasan: Kawasan, lon: number, lat: number, baseLevel: number, gatewayId: string): RobSensor => ({
  kind: "rob",
  id,
  kawasan,
  district: KAWASAN_DISTRICT[kawasan],
  lon,
  lat,
  baseLevel,
  gatewayId,
});

export const ROB_SENSORS: RobSensor[] = [
  rob("ROB-01", "Tambak Lorok", 110.4375, -6.9478, 64, "GW-02"),
  rob("ROB-02", "Tambak Lorok", 110.4421, -6.9496, 52, "GW-02"),
  rob("ROB-03", "Bandarharjo", 110.4192, -6.9548, 44, "GW-02"),
  rob("ROB-04", "Tanjung Emas", 110.4231, -6.9462, 48, "GW-01"),
  rob("ROB-05", "Terboyo/Genuk", 110.4618, -6.9556, 40, "GW-03"),
  rob("ROB-06", "Terboyo/Genuk", 110.4702, -6.9581, 36, "GW-04"),
];

/** Nodes = points that transmit via LoRaWAN (wells with sensor + rob sensors). */
export const NODE_IDS: string[] = [...WELLS.filter((w) => w.hasSensor).map((w) => w.id), ...ROB_SENSORS.map((r) => r.id)];

export function getPoint(id: string): Well | RobSensor | undefined {
  return WELLS.find((w) => w.id === id) ?? ROB_SENSORS.find((r) => r.id === id);
}

export function companyName(id?: string): string {
  return COMPANIES.find((c) => c.id === id)?.name ?? "-";
}

/** Initial (illustrative) thresholds: well quota m³/hari, rob level cm. Admin can change them. */
export const INITIAL_THRESHOLDS: Record<string, number> = {
  "SMR-01": 800,
  "SMR-02": 600,
  "SMR-03": 1000,
  "SMR-04": 1000,
  "SMR-05": 900,
  "SMR-06": 1100,
  "SMR-07": 1200,
  "SMR-08": 700,
  "SMR-09": 600,
  "SMR-10": 950,
  "SMR-11": 500,
  "SMR-12": 400,
  "ROB-01": 120,
  "ROB-02": 120,
  "ROB-03": 110,
  "ROB-04": 130,
  "ROB-05": 100,
  "ROB-06": 100,
};

export const INITIAL_INTERVALS: Record<string, IntervalMinutes> = {
  "SMR-01": 30,
  "SMR-02": 15,
  "SMR-03": 30,
  "SMR-04": 30,
  "SMR-05": 30,
  "SMR-06": 20,
  "SMR-07": 30,
  "SMR-08": 30,
  "SMR-09": 30,
  "SMR-10": 20,
  "ROB-01": 15,
  "ROB-02": 15,
  "ROB-03": 15,
  "ROB-04": 20,
  "ROB-05": 15,
  "ROB-06": 30,
};

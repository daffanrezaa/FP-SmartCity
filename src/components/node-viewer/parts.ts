// Components of the rob monitoring node. Names, functions and specs follow the proposal;
// every number is a design target, not a measured result.
export type PartId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export interface PartInfo {
  id: PartId;
  name: string;
  fn: string;
  spec?: string;
}

export const PARTS: PartInfo[] = [
  {
    id: 1,
    name: "Sensor level ultrasonik",
    fn: "Mengukur jarak ke permukaan genangan; level rob = tinggi pemasangan − jarak.",
    spec: "Ultrasonik IP67, target rentang 0–5 m, target akurasi ±1 cm",
  },
  { id: 2, name: "Lengan sensor", fn: "Menahan sensor tepat di atas genangan." },
  { id: 3, name: "Tiang & pondasi", fn: "Menopang seluruh node." },
  {
    id: 4,
    name: "Casing",
    fn: "Melindungi rangkaian dari air asin dan uap garam.",
    spec: "IP67/IP68, ABS atau SS316, dipasang di atas elevasi rob maksimum",
  },
  { id: 5, name: "Cable gland", fn: "Jalur kabel masuk casing tanpa membuka segel." },
  {
    id: 6,
    name: "Mikrokontroler ESP32/STM32",
    fn: "Membaca sensor, menyimpan buffer lokal (store-and-forward), deep-sleep di antara siklus 15–30 menit.",
    spec: "Low-power",
  },
  {
    id: 7,
    name: "Radio LoRa SX1262",
    fn: "Mengirim uplink dan menerima downlink konfigurasi.",
    spec: "LoRaWAN AS923 (920–923 MHz), AES-128",
  },
  { id: 8, name: "Solar charge controller", fn: "Mengatur pengisian baterai dari panel surya." },
  {
    id: 9,
    name: "Baterai LiFePO4",
    fn: "Menyimpan energi untuk operasi tanpa PLN.",
    spec: "Target operasi ≥ 30 hari tanpa sinar matahari (belum diuji)",
  },
  { id: 10, name: "Panel surya", fn: "Sumber energi di titik tanpa listrik PLN.", spec: "10 W" },
  { id: 11, name: "Antena LoRa", fn: "Memancarkan/menerima sinyal ke gateway.", spec: "920–923 MHz" },
];

export const partById = (id: PartId) => PARTS.find((p) => p.id === id)!;

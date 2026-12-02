import type { PartId } from "./parts";

// One working cycle of the rob node, following the node flowchart in the proposal
// (Gambar 5.5). The real interval is 15–30 minutes; the demo plays it sped up.
export type DemoFx = "wake" | "measure" | "store" | "uplink" | "ack" | "sleep";

export interface DemoStep {
  fx: DemoFx;
  title: string;
  text: string;
  focus: PartId[];
  /** Camera distance relative to where the demo started (< 1 = zoom in). */
  zoom: number;
  /** How far the view centres on the focused parts (0 = whole node, 1 = parts centred). */
  aim: number;
}

export const DEMO_STEPS: DemoStep[] = [
  {
    fx: "wake",
    title: "Bangun dari deep-sleep",
    text: "Mikrokontroler bangun sesuai jadwal dengan daya dari baterai LiFePO4.",
    focus: [6, 9],
    zoom: 0.62,
    aim: 0.9,
  },
  {
    fx: "measure",
    title: "Ukur jarak ke genangan",
    text: "Sensor ultrasonik memancarkan pulsa dan menangkap pantulannya. Level rob = tinggi pemasangan − jarak terukur.",
    focus: [1, 2],
    zoom: 0.8,
    aim: 0.75,
  },
  {
    fx: "store",
    title: "Simpan ke buffer lokal",
    text: "Hasil bacaan dikirim lewat kabel ke mikrokontroler dan disimpan di buffer sebelum dikirim.",
    focus: [1, 5, 6],
    zoom: 0.95,
    aim: 0.5,
  },
  {
    fx: "uplink",
    title: "Kirim uplink LoRa",
    text: "Radio SX1262 mengirim isi buffer lewat antena ke gateway LoRaWAN (920–923 MHz, terenkripsi AES-128).",
    focus: [6, 7, 11],
    zoom: 0.72,
    aim: 0.8,
  },
  {
    fx: "ack",
    title: "Konfirmasi dan downlink",
    text: "Bila terkirim, data dihapus dari buffer dan node memeriksa downlink konfigurasi. Bila gagal, data tetap di buffer dan dikirim ulang pada siklus berikutnya.",
    focus: [6, 7, 11],
    zoom: 0.66,
    aim: 0.85,
  },
  {
    fx: "sleep",
    title: "Tidur sambil mengisi daya",
    text: "Node kembali deep-sleep 15–30 menit. Panel surya 10 W mengisi baterai lewat solar charge controller.",
    focus: [8, 9, 10],
    zoom: 1.0,
    aim: 0.5,
  },
];

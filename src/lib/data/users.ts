import type { DemoUser } from "../types";

// Demo users per role. Login in the prototype is "choose a role" — no passwords.
export const INITIAL_USERS: DemoUser[] = [
  { id: "U-01", name: "Admin Sistem", role: "admin", organization: "Pengelola Pantau Pesisir", email: "admin@pantaupesisir.test", active: true },
  { id: "U-02", name: "Petugas ESDM", role: "petugas", organization: "Dinas ESDM Prov. Jateng", email: "petugas.esdm@pantaupesisir.test", active: true },
  { id: "U-03", name: "Petugas Pemkot", role: "petugas", organization: "Pemkot Semarang", email: "petugas.pemkot@pantaupesisir.test", active: true },
  { id: "U-04", name: "Operator A", role: "operator", organization: "PT Operator A", email: "operator.a@pantaupesisir.test", active: true, companyId: "A" },
  { id: "U-05", name: "Operator B", role: "operator", organization: "PT Operator B", email: "operator.b@pantaupesisir.test", active: true, companyId: "B" },
  { id: "U-06", name: "Operator C", role: "operator", organization: "PT Operator C", email: "operator.c@pantaupesisir.test", active: true, companyId: "C" },
  { id: "U-07", name: "Operator D", role: "operator", organization: "PT Operator D", email: "operator.d@pantaupesisir.test", active: true, companyId: "D" },
  { id: "U-08", name: "Operator E", role: "operator", organization: "PT Operator E", email: "operator.e@pantaupesisir.test", active: false, companyId: "E" },
];

/** Default display name when signing in as a role. */
export const ROLE_DEFAULT_USER: Record<"admin" | "petugas", string> = {
  admin: "Admin Sistem",
  petugas: "Petugas ESDM",
};

export const ROLE_LABEL = {
  admin: "Administrator",
  petugas: "Petugas",
  operator: "Stakeholder",
  publik: "Publik",
} as const;

/** Mock recipient for notification previews. */
export const NOTIFY_EMAIL = "petugas@pantaupesisir.test";

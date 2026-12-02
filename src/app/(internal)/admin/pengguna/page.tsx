"use client";
// Admin: users & roles (KF-09). Prototype login stays "choose a role".
import { useCallback, useState } from "react";
import { Pencil, UserPlus } from "lucide-react";
import { Badge, Banner, Button, DataTable, Field, IconButton, Input, Modal, PageHeader, Panel, Select, Toggle } from "@/components/ui";
import { COMPANIES } from "@/lib/data/points";
import { ROLE_LABEL } from "@/lib/data/users";
import type { DemoUser } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { toast } from "@/store/ui-store";

type Draft = Omit<DemoUser, "id"> & { id?: string };
type Errors = Partial<Record<"name" | "organization" | "email", string>>;

const blank = (): Draft => ({ name: "", role: "petugas", organization: "", email: "", active: true });

function validate(d: Draft): Errors {
  const e: Errors = {};
  if (!d.name.trim()) e.name = "Wajib diisi.";
  if (d.role !== "operator" && !d.organization.trim()) e.organization = "Wajib diisi.";
  if (!d.email.trim()) e.email = "Wajib diisi.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = "Format email tidak valid.";
  return e;
}

export default function PenggunaPage() {
  const users = useDemoStore((s) => s.users);
  const upsertUser = useDemoStore((s) => s.upsertUser);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  // Stable: Modal re-runs its focus effect when onClose changes.
  const close = useCallback(() => setDraft(null), []);

  function save() {
    if (!draft) return;
    const d: Draft =
      draft.role === "operator"
        ? { ...draft, companyId: draft.companyId ?? "A", organization: COMPANIES.find((c) => c.id === (draft.companyId ?? "A"))!.name }
        : { ...draft, companyId: undefined };
    const e = validate(d);
    setErrors(e);
    if (Object.keys(e).length) return;
    const id = d.id ?? `U-${String(users.length + 1).padStart(2, "0")}-${Date.now().toString(36).slice(-3)}`;
    upsertUser({ ...d, id, name: d.name.trim(), email: d.email.trim(), organization: d.organization.trim() });
    toast({ tone: "success", title: "Pengguna disimpan", description: d.name.trim() });
    setDraft(null);
  }

  return (
    <>
      <PageHeader
        title="Pengguna"
        description="Kelola akun dan peran pengguna"
        actions={
          <Button
            icon={<UserPlus size={16} />}
            onClick={() => {
              setErrors({});
              setDraft(blank());
            }}
          >
            Tambah pengguna
          </Button>
        }
      />
      <Banner>Prototipe: masuk tetap lewat pilih peran.</Banner>
      <Panel flush className="mt-4">
        <DataTable<DemoUser>
          caption="Daftar pengguna"
          rows={users}
          rowKey={(u) => u.id}
          columns={[
            { key: "name", header: "Nama", render: (u) => <span className="font-medium text-n-900">{u.name}</span> },
            { key: "role", header: "Peran", render: (u) => <Badge>{ROLE_LABEL[u.role]}</Badge> },
            { key: "org", header: "Instansi/Perusahaan", render: (u) => u.organization },
            { key: "email", header: "Email", render: (u) => u.email },
            {
              key: "active",
              header: "Status",
              render: (u) => <Toggle label={u.active ? "Aktif" : "Nonaktif"} checked={u.active} onChange={(v) => upsertUser({ ...u, active: v })} />,
            },
            {
              key: "act",
              header: "Aksi",
              render: (u) => (
                <IconButton
                  label={`Ubah ${u.name}`}
                  icon={<Pencil size={16} />}
                  onClick={() => {
                    setErrors({});
                    setDraft({ ...u });
                  }}
                />
              ),
            },
          ]}
        />
      </Panel>

      <Modal
        open={draft !== null}
        onClose={close}
        title={draft?.id ? "Ubah pengguna" : "Tambah pengguna"}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDraft(null)}>
              Batal
            </Button>
            <Button onClick={save}>Simpan</Button>
          </>
        }
      >
        {draft && (
          <form
            noValidate
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <Field label="Nama" required error={errors.name}>
              {({ id, describedBy, invalid }) => (
                <Input id={id} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} invalid={invalid} aria-describedby={describedBy} aria-required />
              )}
            </Field>
            <Field label="Peran" required>
              {({ id }) => (
                <Select id={id} value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as DemoUser["role"] })}>
                  <option value="admin">{ROLE_LABEL.admin}</option>
                  <option value="petugas">{ROLE_LABEL.petugas}</option>
                  <option value="operator">{ROLE_LABEL.operator}</option>
                </Select>
              )}
            </Field>
            {draft.role === "operator" ? (
              <Field label="Perusahaan" required>
                {({ id }) => (
                  <Select id={id} value={draft.companyId ?? "A"} onChange={(e) => setDraft({ ...draft, companyId: e.target.value })}>
                    {COMPANIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            ) : (
              <Field label="Instansi" required error={errors.organization}>
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    value={draft.organization}
                    onChange={(e) => setDraft({ ...draft, organization: e.target.value })}
                    invalid={invalid}
                    aria-describedby={describedBy}
                    aria-required
                  />
                )}
              </Field>
            )}
            <Field label="Email" required error={errors.email}>
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  invalid={invalid}
                  aria-describedby={describedBy}
                  aria-required
                />
              )}
            </Field>
            <button type="submit" hidden />
          </form>
        )}
      </Modal>
    </>
  );
}

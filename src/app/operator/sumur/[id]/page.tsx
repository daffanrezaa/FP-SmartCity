import { PointDetail } from "@/components/point/PointDetail";
import { WELLS } from "@/lib/data/points";

export function generateStaticParams() {
  return WELLS.map((w) => ({ id: w.id }));
}

// Stakeholders only see their own wells; PointDetail shows "Sumur tidak ditemukan." otherwise.
export default async function OperatorWellPage({ params }: PageProps<"/operator/sumur/[id]">) {
  const { id } = await params;
  return <PointDetail id={decodeURIComponent(id)} mode="operator" />;
}

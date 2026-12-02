import { PointDetail } from "@/components/point/PointDetail";
import { ROB_SENSORS, WELLS } from "@/lib/data/points";

export function generateStaticParams() {
  return [...WELLS, ...ROB_SENSORS].map((p) => ({ id: p.id }));
}

export default async function TitikPage({ params }: PageProps<"/titik/[id]">) {
  const { id } = await params;
  return <PointDetail id={decodeURIComponent(id)} mode="internal" />;
}

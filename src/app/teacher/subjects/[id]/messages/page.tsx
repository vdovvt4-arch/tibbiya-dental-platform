import { redirect } from "next/navigation";

export default async function TeacherSubjectMessagesDisabledPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/teacher/subjects/${id}/lectures`);
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, Bell, Check, Download, Printer, Search, ShieldAlert, Sliders, Trash2 } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { accountStatusMeta } from "@/lib/college";
import { downloadCsv } from "@/lib/csv";
import { printOfficialReport } from "@/lib/print-report";
import type { AccountStatus, Stage } from "@/lib/types";
import { adminDeleteStudent, adminSendStudentNotice, adminToggleStageRep, adminUpdateStudent } from "./actions";

export interface AdminStudentItem {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  stage_id: number | null;
  section: string | null;
  account_status: AccountStatus;
  dean_note: string | null;
  is_stage_rep?: boolean;
  university_id?: string | null;
  study_type?: "صباحي" | "مسائي" | null;
  absent_count: number;
}

export function AdminStudentsManager({
  students,
  stages,
  sections,
}: {
  students: AdminStudentItem[];
  stages: Stage[];
  sections: string[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noticeId, setNoticeId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const stageMap = new Map(stages.map((s) => [s.id, s.name]));

  const filtered = students.filter((st) => {
    if (stageFilter !== "all" && String(st.stage_id ?? "") !== stageFilter) return false;
    if (statusFilter !== "all" && st.account_status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        (st.full_name ?? "").toLowerCase().includes(q) ||
        (st.email ?? "").toLowerCase().includes(q) ||
        (st.phone ?? "").toLowerCase().includes(q) ||
        (st.university_id ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  function handleSaveStudent(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminUpdateStudent(formData);
      if (res.error) {
        alert(res.error);
      } else {
        setEditingId(null);
        setFeedback("تم تحديث بيانات وحالة الطالب بنجاح ✓");
        router.refresh();
      }
    });
  }

  function handleSendNotice(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminSendStudentNotice(formData);
      if (res.error) {
        alert(res.error);
      } else {
        setNoticeId(null);
        setFeedback("تم إرسال التبليغ المباشر من العمادة للطالب ✓");
      }
    });
  }

  function handleToggleRep(studentId: string, nextRep: boolean) {
    setFeedback(null);
    const fd = new FormData();
    fd.set("student_id", studentId);
    fd.set("is_stage_rep", String(nextRep));
    startTransition(async () => {
      const res = await adminToggleStageRep(fd);
      if (res.error) {
        alert(res.error);
      } else {
        setFeedback(nextRep ? "تم تعيين الطالب ممثلاً لمرحلته بنجاح ✓" : "تم إلغاء صفة ممثل المرحلة ✓");
        router.refresh();
      }
    });
  }

  function handleDeleteStudent(studentId: string, studentName: string | null) {
    if (!confirm(`هل أنت متأكد من طرد وحذف الطالب "${studentName ?? "طالب"}" نهائياً من المنصة؟ لا يمكن التراجع عن هذا الإجراء.`)) {
      return;
    }
    setFeedback(null);
    const fd = new FormData();
    fd.set("student_id", studentId);
    startTransition(async () => {
      const res = await adminDeleteStudent(fd);
      if (res.error) {
        alert(res.error);
      } else {
        setFeedback("تم طرد وحذف الطالب نهائياً من المنصة ✓");
        router.refresh();
      }
    });
  }

  function handleExportStudentsCsv() {
    const headers = [
      "رقم الهوية الجامعية",
      "الاسم الكامل",
      "المرحلة",
      "الشعبة",
      "الدراسة",
      "البريد الإلكتروني",
      "الهاتف",
      "عدد الغيابات",
      "الحالة",
    ];
    const rows = filtered.map((st) => [
      st.university_id ?? "",
      st.full_name ?? "",
      st.stage_id ? (stageMap.get(st.stage_id) ?? "") : "",
      st.section ?? "",
      st.study_type ?? "صباحي",
      st.email ?? "",
      st.phone ?? "",
      st.absent_count,
      (accountStatusMeta[st.account_status] ?? accountStatusMeta.active).label,
    ]);
    downloadCsv("سجل-الطلبة", headers, rows);
  }

  function handleExportStudentsPdf() {
    const columns = ["رقم الهوية", "الاسم الكامل", "المرحلة", "الشعبة", "الدراسة", "الغيابات", "الحالة"];
    const rows = filtered.map((st) => [
      st.university_id ?? "—",
      st.full_name ?? "طالب",
      st.stage_id ? (stageMap.get(st.stage_id) ?? `المرحلة ${st.stage_id}`) : "—",
      st.section ? `شعبة ${st.section}` : "—",
      st.study_type ?? "صباحي",
      st.absent_count,
      (accountStatusMeta[st.account_status] ?? accountStatusMeta.active).label,
    ]);

    printOfficialReport({
      title: "سجل الطلبة والغيابات — عمادة كلية طب الأسنان",
      subtitle: stageFilter === "all" ? "تقرير شامل لجميع المراحل" : `تقرير ${stageMap.get(Number(stageFilter)) ?? ""}`,
      summaryCards: [
        { label: "إجمالي الطلبة بالجدول", value: filtered.length },
        { label: "تحت الإنذار / محروم", value: filtered.filter((s) => s.account_status === "warned" || s.account_status === "suspended").length },
      ],
      columns,
      rows,
      signatureRight: "مسؤول شؤون الطلبة / التسجيل",
      signatureLeft: "مصادقة عميد كلية طب الأسنان",
    });
  }

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute top-3 right-3.5 size-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم الطالب، رقم الهوية، البريد، أو الهاتف..."
            className="input pr-10"
          />
        </div>
        <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="input w-40">
          <option value="all">كل المراحل</option>
          {stages.map((st) => (
            <option key={st.id} value={String(st.id)}>{st.name}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input w-40">
          <option value="all">كل الحالات</option>
          <option value="active">نشط ومنتظم</option>
          <option value="warned">تحت إنذار العمادة</option>
          <option value="excused">مجاز إدارياً</option>
          <option value="suspended">مجمّد / محروم</option>
        </select>
        <Button type="button" variant="secondary" size="sm" onClick={handleExportStudentsCsv}>
          <Download className="size-4" /> تصدير CSV
        </Button>
        <Button type="button" variant="primary" size="sm" onClick={handleExportStudentsPdf}>
          <Printer className="size-4" /> تصدير PDF رسمي
        </Button>
      </Card>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <Check className="size-4" />
          {feedback}
        </div>
      )}

      {filtered.length === 0 ? (
        <Card className="py-12 text-center text-sm text-slate-500">لا يوجد طلاب مطابقون للبحث.</Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((st) => {
            const meta = accountStatusMeta[st.account_status] ?? accountStatusMeta.active;
            const isEditing = editingId === st.id;
            const isSendingNotice = noticeId === st.id;

            return (
              <Card key={st.id} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">{st.full_name ?? "طالب"}</h3>
                      <Badge tone="brand">{st.stage_id ? stageMap.get(st.stage_id) : "—"}</Badge>
                      {st.university_id && <Badge tone="slate">🪪 {st.university_id}</Badge>}
                      {st.study_type && <Badge tone="slate">{st.study_type}</Badge>}
                      {st.is_stage_rep && <Badge tone="amber">🎖️ ممثل المرحلة</Badge>}
                      {st.section && <Badge tone="slate">شعبة {st.section}</Badge>}
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      {st.absent_count > 0 && (
                        <Badge tone={st.absent_count >= 3 ? "red" : "amber"}>
                          {st.absent_count} غياب مسجل
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500" dir="ltr">
                      {st.email}{st.phone ? ` · ${st.phone}` : ""}
                    </p>
                    {st.dean_note && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                        <ShieldAlert className="size-3.5" /> ملاحظة العمادة: {st.dean_note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={st.is_stage_rep ? "primary" : "white"}
                      disabled={isPending}
                      onClick={() => handleToggleRep(st.id, !st.is_stage_rep)}
                    >
                      <Award className="size-3.5" />
                      {st.is_stage_rep ? "إلغاء ممثل المرحلة" : "تعيين ممثل مرحلة"}
                    </Button>
                    <Button
                      size="sm"
                      variant={isEditing ? "primary" : "white"}
                      onClick={() => {
                        setEditingId(isEditing ? null : st.id);
                        setNoticeId(null);
                      }}
                    >
                      <Sliders className="size-3.5" /> إدارة المرحلة والحالة
                    </Button>
                    <Button
                      size="sm"
                      variant={isSendingNotice ? "primary" : "secondary"}
                      onClick={() => {
                        setNoticeId(isSendingNotice ? null : st.id);
                        setEditingId(null);
                      }}
                    >
                      <Bell className="size-3.5" /> إرسال إنذار/تبليغ
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={isPending}
                      onClick={() => handleDeleteStudent(st.id, st.full_name)}
                    >
                      <Trash2 className="size-3.5" /> حذف وطرد
                    </Button>
                  </div>
                </div>

                {isEditing && (
                  <form action={handleSaveStudent} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    <input type="hidden" name="student_id" value={st.id} />
                    <div>
                      <label className="label">المرحلة الدراسية</label>
                      <select name="stage_id" defaultValue={st.stage_id ?? 1} className="input">
                        {stages.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label">الشعبة</label>
                      <select name="section" defaultValue={st.section ?? "A"} className="input">
                        {sections.map((sec) => (
                          <option key={sec} value={sec}>شعبة {sec}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label">الحالة الأكاديمية</label>
                      <select name="account_status" defaultValue={st.account_status} className="input">
                        <option value="active">نشط ومنتظم</option>
                        <option value="warned">تحت إنذار العمادة</option>
                        <option value="excused">مجاز إدارياً</option>
                        <option value="suspended">مجمّد / محروم</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">الدراسة</label>
                      <select name="study_type" defaultValue={st.study_type ?? "صباحي"} className="input">
                        <option value="صباحي">صباحي</option>
                        <option value="مسائي">مسائي</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label">رقم الهوية الجامعية</label>
                      <input
                        name="university_id"
                        dir="ltr"
                        defaultValue={st.university_id ?? ""}
                        placeholder="25101138"
                        className="input text-right"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label">ملاحظة العمادة (تظهر للطالب)</label>
                      <input
                        name="dean_note"
                        defaultValue={st.dean_note ?? ""}
                        placeholder="مثال: ترقية إلى المرحلة التالية / إنذار غياب رسمي"
                        className="input"
                      />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-4">
                      <label className="label">إعادة تعيين كلمة مرور الطالب (اختياري — عند النسيان)</label>
                      <input
                        type="text"
                        name="new_password"
                        dir="ltr"
                        minLength={6}
                        placeholder="اتركه فارغاً للإبقاء على الرمز الحالي، أو اكتب رمزاً جديداً (6 أحرف+)"
                        className="input text-right"
                      />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
                      <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>إلغاء</Button>
                      <Button type="submit" size="sm" disabled={isPending}>حفظ التعديلات</Button>
                    </div>
                  </form>
                )}

                {isSendingNotice && (
                  <form action={handleSendNotice} className="space-y-3 rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
                    <input type="hidden" name="student_id" value={st.id} />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input name="title" required placeholder="عنوان التبليغ من العمادة" className="input" />
                      <input name="body" required placeholder="نص الرسالة أو الإنذار المباشر للطالب..." className="input" />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" size="sm" variant="ghost" onClick={() => setNoticeId(null)}>إلغاء</Button>
                      <Button type="submit" size="sm" disabled={isPending}>إرسال الإشعار الآن</Button>
                    </div>
                  </form>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

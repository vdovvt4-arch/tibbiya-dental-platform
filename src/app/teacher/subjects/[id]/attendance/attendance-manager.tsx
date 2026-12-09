"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Download,
  Lock,
  Plus,
  Printer,
  Search,
  Trash2,
  Unlock,
  UserX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import { sections as allSections } from "@/lib/site";
import { getAbsenceWarning } from "@/lib/absence";
import { downloadCsv } from "@/lib/csv";
import { printOfficialReport } from "@/lib/print-report";
import { cn } from "@/lib/utils";
import type {
  AbsenceThresholds,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
} from "@/lib/types";
import {
  createAttendanceSession,
  deleteAttendanceSession,
  saveAttendanceRecords,
  teacherUploadAbsenceListAction,
  toggleSessionOpen,
} from "./actions";
import { LiveQr } from "./live-qr";
import { BarcodeAttendanceScanner } from "./barcode-scanner";
import { SmartAbsenceUploader } from "@/components/smart-absence-uploader";

export interface AttendanceStudent {
  id: string;
  full_name: string | null;
  email: string | null;
  section: string | null;
  university_id?: string | null;
  study_type?: string | null;
}

const statusButtons: { value: AttendanceStatus; label: string; activeClass: string }[] = [
  { value: "present", label: "حاضر", activeClass: "bg-emerald-600 text-white" },
  { value: "absent", label: "غائب", activeClass: "bg-red-600 text-white" },
  { value: "excused", label: "مجاز", activeClass: "bg-amber-500 text-white" },
  { value: "late", label: "متأخر", activeClass: "bg-brand-600 text-white" },
];

export function AttendanceManager({
  subjectId,
  subjectName,
  hasPractical,
  courseType = "theory",
  students,
  sessions,
  records,
  thresholds,
}: {
  subjectId: string;
  subjectName: string;
  hasPractical: boolean;
  courseType?: "theory" | "practical";
  students: AttendanceStudent[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  thresholds: AbsenceThresholds;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedId, setSelectedId] = useState<string | null>(sessions[0]?.id ?? null);

  // نموذج جلسة جديدة
  const [showNew, setShowNew] = useState(sessions.length === 0);
  const [title, setTitle] = useState(`محاضرة ${sessions.length + 1}`);
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [isPractical, setIsPractical] = useState(courseType === "practical");
  const [section, setSection] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);

  // فلترة الطلاب
  const [search, setSearch] = useState("");
  const [secFilter, setSecFilter] = useState<string>("all");

  const activeSession = sessions.find((s) => s.id === selectedId) ?? null;

  // حالة الحضور المحلية للجلسة المختارة
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});
  const [dirty, setDirty] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId) {
      setDraft({});
      setDirty(false);
      return;
    }
    const map: Record<string, AttendanceStatus> = {};
    for (const r of records) {
      if (r.session_id === selectedId) {
        map[r.student_id] = r.status;
      }
    }
    setDraft(map);
    setDirty(false);
    setSavedMsg(null);
  }, [selectedId, records]);

  // مزامنة الحضور بالوقت الحقيقي عند مسح الطلبة لرمز QR
  useEffect(() => {
    if (!selectedId) return;
    const supabase = createBrowserSupabase();
    const channel = supabase
      .channel(`realtime-attendance-${selectedId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "attendance_records",
          filter: `session_id=eq.${selectedId}`,
        },
        (payload) => {
          const rec = payload.new as { student_id?: string; status?: AttendanceStatus } | undefined;
          if (rec?.student_id && rec?.status) {
            setDraft((prev) => ({ ...prev, [rec.student_id!]: rec.status! }));
          }
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selectedId, router]);

  // حساب إجمالي غيابات كل طالب في المادة
  const absentCountByStudent = new Map<string, number>();
  for (const r of records) {
    if (r.status === "absent") {
      absentCountByStudent.set(r.student_id, (absentCountByStudent.get(r.student_id) ?? 0) + 1);
    }
  }

  const methodByStudent = new Map<string, "qr" | "manual">();
  if (selectedId) {
    for (const r of records) {
      if (r.session_id === selectedId) {
        methodByStudent.set(r.student_id, r.method);
      }
    }
  }

  async function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const res = await createAttendanceSession(subjectId, {
      title,
      session_date: sessionDate,
      is_practical: isPractical,
      section: section || null,
    });
    if (res.error || !res.sessionId) {
      setFormError(res.error ?? "تعذر إنشاء الجلسة");
      return;
    }
    setSelectedId(res.sessionId);
    setShowNew(false);
    setTitle(`محاضرة ${sessions.length + 2}`);
    router.refresh();
  }

  function setStudentStatus(studentId: string, status: AttendanceStatus) {
    setDraft((prev) => ({ ...prev, [studentId]: status }));
    setDirty(true);
    setSavedMsg(null);
  }

  function markRemainingAbsent(visibleStudents: AttendanceStudent[]) {
    setDraft((prev) => {
      const next = { ...prev };
      for (const st of visibleStudents) {
        if (!next[st.id]) next[st.id] = "absent";
      }
      return next;
    });
    setDirty(true);
    setSavedMsg(null);
  }

  function handleSaveSheet() {
    if (!activeSession) return;
    const payload = Object.entries(draft).map(([student_id, status]) => ({
      student_id,
      status,
    }));
    startTransition(async () => {
      const res = await saveAttendanceRecords(subjectId, activeSession.id, payload);
      if (res.error) {
        alert(res.error);
      } else {
        setDirty(false);
        setSavedMsg("تم حفظ سجل الحضور بنجاح ✓");
        router.refresh();
      }
    });
  }

  function handleExportCsv() {
    const orderedSessions = [...sessions].sort((a, b) => a.session_date.localeCompare(b.session_date));
    const headers = [
      "رقم الهوية الجامعية",
      "الاسم الكامل",
      "الشعبة",
      "الدراسة",
      "البريد الإلكتروني",
      ...orderedSessions.map((s) => `${s.title} (${s.session_date})`),
      "مجموع الغيابات",
      "حالة الإنذار",
    ];

    const recLookup = new Map<string, AttendanceStatus>();
    for (const r of records) {
      recLookup.set(`${r.session_id}:${r.student_id}`, r.status);
    }

    const arStatus: Record<AttendanceStatus, string> = {
      present: "حاضر",
      absent: "غائب",
      excused: "مجاز",
      late: "متأخر",
    };

    const rows = students.map((st) => {
      const abs = absentCountByStudent.get(st.id) ?? 0;
      const warn = getAbsenceWarning(abs, thresholds);
      return [
        st.university_id ?? "",
        st.full_name ?? "",
        st.section ?? "",
        st.study_type ?? "صباحي",
        st.email ?? "",
        ...orderedSessions.map((ses) => {
          const v = recLookup.get(`${ses.id}:${st.id}`);
          return v ? arStatus[v] : "";
        }),
        abs,
        warn.label ?? "سليم",
      ];
    });

    downloadCsv(`حضور-${subjectName}`, headers, rows);
  }

  function handleExportPdf() {
    const columns = ["رقم الهوية", "اسم الطالب", "الشعبة", "الدراسة", "إجمالي الغيابات", "حالة الإنذار"];
    let warnedCount = 0;
    const rows = visibleStudents.map((st) => {
      const abs = absentCountByStudent.get(st.id) ?? 0;
      const warn = getAbsenceWarning(abs, thresholds);
      if (warn.level !== "none") warnedCount++;
      return [
        st.university_id ?? "—",
        st.full_name ?? "طالب",
        st.section ? `شعبة ${st.section}` : "—",
        st.study_type ?? "صباحي",
        abs,
        warn.label ?? "سليم",
      ];
    });

    printOfficialReport({
      title: `كشف الغيابات والإنذارات — ${subjectName}`,
      subtitle: "تقرير رسمي موثق لحضور وغيابات الطلبة والإنذارات الإدارية",
      meta: [
        { label: "المادة", value: subjectName },
        { label: "عدد الجلسات", value: String(sessions.length) },
        { label: "حد الإنذار الأولي", value: `${thresholds.first_warning} غيابات` },
        { label: "حد الإنذار النهائي", value: `${thresholds.final_warning} غيابات` },
      ],
      summaryCards: [
        { label: "إجمالي الطلبة", value: visibleStudents.length },
        { label: "الجلسات المسجلة", value: sessions.length },
        { label: "طلبة لديهم إنذار", value: warnedCount },
      ],
      columns,
      rows,
    });
  }

  const visibleStudents = students.filter((st) => {
    if (activeSession?.section && st.section !== activeSession.section) return false;
    if (secFilter !== "all" && st.section !== secFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        (st.full_name ?? "").toLowerCase().includes(q) ||
        (st.email ?? "").toLowerCase().includes(q) ||
        (st.university_id ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <SmartAbsenceUploader
        fixedSubjectId={subjectId}
        onUploadAction={(fd) => teacherUploadAbsenceListAction(subjectId, fd)}
      />
      {/* شريط الإجراءات */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setShowNew((v) => !v)}>
            <Plus className="size-4" />
            فتح جلسة حضور جديدة
          </Button>
          {sessions.length > 0 && (
            <>
              <Button variant="white" onClick={handleExportCsv}>
                <Download className="size-4" />
                تصدير السجل (Excel CSV)
              </Button>
              <Button variant="secondary" onClick={handleExportPdf}>
                <Printer className="size-4" />
                تصدير PDF رسمي
              </Button>
            </>
          )}
        </div>
        <p className="text-xs text-slate-500">
          حدود الغياب المعتمدة: إنذار أولي عند <strong>{thresholds.first_warning}</strong> · إنذار نهائي عند{" "}
          <strong>{thresholds.final_warning}</strong>
        </p>
      </div>

      {/* نموذج فتح جلسة */}
      {showNew && (
        <Card className="border-brand-200 shadow-soft">
          <h2 className="text-lg font-bold text-slate-900">فتح جلسة حضور جديدة</h2>
          <form onSubmit={handleCreateSession} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label">عنوان الجلسة</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="label">التاريخ</label>
              <input
                type="date"
                required
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="input"
              />
            </div>
            {hasPractical && (
              <div>
                <label className="label">النوع</label>
                <select
                  value={isPractical ? "practical" : "theory"}
                  onChange={(e) => setIsPractical(e.target.value === "practical")}
                  className="input"
                >
                  <option value="theory">نظري</option>
                  <option value="practical">عملي</option>
                </select>
              </div>
            )}
            <div>
              <label className="label">الشعبة المستهدفة</label>
              <select value={section} onChange={(e) => setSection(e.target.value)} className="input">
                <option value="">جميع الشعب</option>
                {allSections.map((sec) => (
                  <option key={sec} value={sec}>شعبة {sec}</option>
                ))}
              </select>
            </div>
            {formError && (
              <p className="sm:col-span-2 lg:col-span-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </p>
            )}
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowNew(false)}>
                إلغاء
              </Button>
              <Button type="submit">فتح الجلسة وتوليد QR</Button>
            </div>
          </form>
        </Card>
      )}

      {/* قائمة الجلسات + تفاصيل الجلسة المختارة */}
      {sessions.length === 0 ? (
        <Card className="py-12 text-center text-slate-500">
          لم تُفتح أي جلسة حضور لهذه المادة بعد. اضغط على «فتح جلسة حضور جديدة» للبدء.
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* قائمة الجلسات */}
          <div className="space-y-2 lg:col-span-4">
            <h3 className="text-sm font-bold text-slate-700">جلسات المادة ({sessions.length})</h3>
            <div className="max-h-[70vh] space-y-2 overflow-y-auto pl-1">
              {sessions.map((s) => {
                const countPresent = records.filter(
                  (r) => r.session_id === s.id && (r.status === "present" || r.status === "late"),
                ).length;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={cn(
                      "w-full cursor-pointer rounded-2xl border p-4 text-right transition",
                      selectedId === s.id
                        ? "border-brand-600 bg-brand-50/70 ring-2 ring-brand-100"
                        : "border-slate-200 bg-white hover:border-brand-200",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{s.title}</span>
                      {s.is_open ? (
                        <Badge tone="green">مفتوحة</Badge>
                      ) : (
                        <Badge tone="slate">مغلقة</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {s.session_date} · {s.is_practical ? "عملي" : "نظري"}
                      {s.section ? ` · شعبة ${s.section}` : ""} · حضر {countPresent}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* تفاصيل الجلسة المختارة */}
          {activeSession && (
            <div className="space-y-6 lg:col-span-8">
              <Card className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold text-slate-900">{activeSession.title}</h2>
                      <Badge tone={activeSession.is_practical ? "green" : "slate"}>
                        {activeSession.is_practical ? "عملي" : "نظري"}
                      </Badge>
                      {activeSession.section && (
                        <Badge tone="brand">شعبة {activeSession.section}</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">التاريخ: {activeSession.session_date}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={activeSession.is_open ? "secondary" : "primary"}
                      disabled={isPending}
                      onClick={() =>
                        startTransition(() =>
                          toggleSessionOpen(subjectId, activeSession.id, !activeSession.is_open),
                        )
                      }
                    >
                      {activeSession.is_open ? (
                        <>
                          <Lock className="size-4" /> إغلاق مسح QR
                        </>
                      ) : (
                        <>
                          <Unlock className="size-4" /> إعادة فتح QR
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={isPending}
                      onClick={() => {
                        if (confirm("حذف هذه الجلسة وجميع سجلاتها نهائياً؟")) {
                          startTransition(async () => {
                            await deleteAttendanceSession(subjectId, activeSession.id);
                            setSelectedId(sessions.find((x) => x.id !== activeSession.id)?.id ?? null);
                          });
                        }
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                {activeSession.is_open && (
                  <div className="space-y-4">
                    <LiveQr sessionId={activeSession.id} sessionTitle={activeSession.title} />
                    <BarcodeAttendanceScanner
                      subjectId={subjectId}
                      sessionId={activeSession.id}
                      onStudentMarked={(studentId) => {
                        setDraft((prev) => ({ ...prev, [studentId]: "present" }));
                        router.refresh();
                      }}
                    />
                  </div>
                )}
              </Card>

              {/* إحصائيات الجلسة المباشرة */}
              {(() => {
                const presentCount = visibleStudents.filter((s) => draft[s.id] === "present").length;
                const absentCount = visibleStudents.filter((s) => draft[s.id] === "absent").length;
                const excusedCount = visibleStudents.filter((s) => draft[s.id] === "excused").length;
                const lateCount = visibleStudents.filter((s) => draft[s.id] === "late").length;
                const pct = visibleStudents.length > 0 ? Math.round(((presentCount + lateCount) / visibleStudents.length) * 100) : 0;
                return (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-center dark:border-emerald-500/30 dark:bg-emerald-500/10">
                      <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">حاضر</p>
                      <p className="text-xl font-black text-emerald-700 dark:text-emerald-200">{presentCount}</p>
                    </div>
                    <div className="rounded-2xl border border-red-200 bg-red-50/70 p-3 text-center dark:border-red-500/30 dark:bg-red-500/10">
                      <p className="text-[11px] font-bold text-red-700 dark:text-red-300">غائب</p>
                      <p className="text-xl font-black text-red-700 dark:text-red-200">{absentCount}</p>
                    </div>
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-center dark:border-amber-500/30 dark:bg-amber-500/10">
                      <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">مجاز</p>
                      <p className="text-xl font-black text-amber-700 dark:text-amber-200">{excusedCount}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center dark:border-slate-700 dark:bg-slate-800/50">
                      <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">متأخر</p>
                      <p className="text-xl font-black text-slate-700 dark:text-slate-200">{lateCount}</p>
                    </div>
                    <div className="col-span-2 rounded-2xl border border-brand-200 bg-brand-50/70 p-3 text-center dark:border-brand-500/30 dark:bg-brand-500/10 sm:col-span-1">
                      <p className="text-[11px] font-bold text-brand-700 dark:text-brand-300">نسبة الحضور</p>
                      <p className="text-xl font-black text-brand-700 dark:text-brand-200">{pct}%</p>
                    </div>
                  </div>
                );
              })()}

              {/* ورقة الحضور اليدوي */}
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-bold text-slate-900">
                    قائمة الطلاب ({visibleStudents.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => markRemainingAbsent(visibleStudents)}
                    >
                      <UserX className="size-4" />
                      تسجيل الباقين كغائب
                    </Button>
                    <Button size="sm" disabled={!dirty || isPending} onClick={handleSaveSheet}>
                      <Check className="size-4" />
                      {isPending ? "جارٍ الحفظ..." : "حفظ التعديلات"}
                    </Button>
                  </div>
                </div>

                {savedMsg && (
                  <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
                    {savedMsg}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-48">
                    <Search className="pointer-events-none absolute top-3 right-3 size-4 text-slate-400" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="ابحث باسم الطالب أو رقم الهوية..."
                      className="input pr-9"
                    />
                  </div>
                  {!activeSession.section && (
                    <select
                      value={secFilter}
                      onChange={(e) => setSecFilter(e.target.value)}
                      className="input w-36"
                    >
                      <option value="all">كل الشعب</option>
                      {allSections.map((sec) => (
                        <option key={sec} value={sec}>شعبة {sec}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="divide-y divide-slate-100">
                  {visibleStudents.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-400">لا يوجد طلاب مطابقون.</p>
                  ) : (
                    visibleStudents.map((st) => {
                      const current = draft[st.id];
                      const method = methodByStudent.get(st.id);
                      const absTotal = absentCountByStudent.get(st.id) ?? 0;
                      const warn = getAbsenceWarning(absTotal, thresholds);

                      return (
                        <div
                          key={st.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {st.full_name ?? st.email}
                              </span>
                              {st.university_id && <Badge tone="slate">🪪 {st.university_id}</Badge>}
                              {st.section && <Badge tone="slate">شعبة {st.section}</Badge>}
                              {method === "qr" && <Badge tone="brand">QR</Badge>}
                              {warn.label && <Badge tone={warn.tone}>{warn.label}</Badge>}
                            </div>
                            <p className="text-xs text-slate-400">إجمالي الغياب في المادة: {absTotal}</p>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {statusButtons.map((btn) => (
                              <button
                                key={btn.value}
                                type="button"
                                onClick={() => setStudentStatus(st.id, btn.value)}
                                className={cn(
                                  "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                                  current === btn.value
                                    ? btn.activeClass
                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                                )}
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

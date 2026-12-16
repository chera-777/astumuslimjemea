import { useState, useEffect, useCallback, useRef, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { SEO } from "@/components/SEO";
import { AppLayout } from "@/components/layout/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FileCheck,
  FileUp,
  HelpCircle,
  History,
  IdCard,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ScanText,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  ASTU_DEPARTMENTS,
  CLASS_YEARS,
  SEMESTERS,
  getAcademicSchoolOptions,
  getDepartmentsForAcademicSelection,
  requiresSchoolSelection,
} from "@/lib/astuDepartments";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  VERIFICATION_STEPS_BY_METHOD,
  checkConsistency,
  extractIdMetadataFromText,
  getVerificationProgress,
  validateAstuStudentId,
  type ActiveVerificationMethodOption,
  type VerificationStatus,
} from "@/features/verification/verificationLogic";
import {
  extractBrowserOcrText,
  loadMyVerification,
  resolveIdCardPreviewUrl,
  runAutomatedPortalLookup,
  submitIdCardVerification,
  uploadStudentIdCard,
  type AutomatedLookupResult,
  type StudentVerificationRecord,
  type VerificationAuditEntry,
} from "@/features/verification/verificationService";
import { VerificationManager } from "@/components/admin/VerificationManager";

const STATUS_CONFIG: Record<
  VerificationStatus,
  { label: string; colorClass: string; icon: typeof CheckCircle2; description: string }
> = {
  unverified: {
    label: "Unverified",
    colorClass: "bg-secondary/50 text-foreground border-border",
    icon: HelpCircle,
    description:
      "Select one of the two independent methods below to verify your ASTU student enrollment.",
  },
  pending_automated: {
    label: "Checking ASTU Records",
    colorClass: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30",
    icon: Loader2,
    description: "Checking ASTU enrollment records automatically…",
  },
  automatically_verified: {
    label: "Automatically Verified",
    colorClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    icon: ShieldCheck,
    description:
      "Your ASTU enrollment matched automatically. Your academic profile and student access are verified.",
  },
  additional_identification_required: {
    label: "Action Needed · Switch or Retry",
    colorClass: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/35",
    icon: FileUp,
    description:
      "Automated lookup did not return a unique match. Refine your academic details and retry, or upload your ASTU Student ID card directly.",
  },
  pending_admin_review: {
    label: "Pending Administrator Review",
    colorClass: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    icon: Clock,
    description:
      "Your ASTU Student ID card has been submitted and is waiting for administrator confirmation.",
  },
  verified: {
    label: "Verified ASTU Student",
    colorClass: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/40",
    icon: UserCheck,
    description:
      "Your ASTU enrollment is verified. All student portals and campus community features are active.",
  },
  rejected: {
    label: "Verification Rejected",
    colorClass: "bg-destructive/15 text-destructive dark:text-red-400 border-destructive/40",
    icon: XCircle,
    description:
      "Your previous submission could not be verified. Review the feedback below and retry or upload a clearer ID card.",
  },
};

export function StudentVerificationPage() {
  const { user, profile, roles, refreshProfile } = useAuth();
  const effectiveUserId = user?.id ?? "preview-student";
  const isAdmin = roles.includes("admin") || roles.includes("super_admin");
  const isAdminOrAmir = isAdmin || roles.includes("amir") || !isSupabaseConfigured;

  const [loading, setLoading] = useState(true);
  const [activeMethod, setActiveMethod] = useState<ActiveVerificationMethodOption>("automated_lookup");
  const hasInitializedMethod = useRef(false);

  const [runningAuto, setRunningAuto] = useState(false);
  const [submittingId, setSubmittingId] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [record, setRecord] = useState<StudentVerificationRecord | null>(null);
  const [auditLogs, setAuditLogs] = useState<VerificationAuditEntry[]>([]);
  const [signedIdPreviewUrl, setSignedIdPreviewUrl] = useState<string | null>(null);
  const [autoOutcome, setAutoOutcome] = useState<{
    kind: AutomatedLookupResult["outcomeKind"];
    message: string;
  } | null>(null);

  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [studentId, setStudentId] = useState(profile?.student_id ?? "");
  const [batchYear, setBatchYear] = useState(profile?.batch_year ?? "");
  const [semester, setSemester] = useState(profile?.semester ?? "");
  const [academicSchool, setAcademicSchool] = useState(profile?.academic_school ?? "");
  const [department, setDepartment] = useState(profile?.department ?? "");
  const [idCardStoragePath, setIdCardStoragePath] = useState(profile?.id_card_url ?? "");
  const [ocrTextInput, setOcrTextInput] = useState("");
  const [extractedMeta, setExtractedMeta] = useState<StudentVerificationRecord["ocr_extracted"]>(null);

  const syncFormFromRecord = useCallback((rec: StudentVerificationRecord | null) => {
    if (!rec) return;
    if (rec.full_name) setFullName(rec.full_name);
    if (rec.student_id) setStudentId(rec.student_id);
    if (rec.batch_year) setBatchYear(rec.batch_year);
    if (rec.semester) setSemester(rec.semester);
    if (rec.academic_school) setAcademicSchool(rec.academic_school);
    if (rec.department) setDepartment(rec.department);
    if (rec.id_card_url) setIdCardStoragePath(rec.id_card_url);
    if (rec.ocr_extracted) setExtractedMeta(rec.ocr_extracted);

    if (!hasInitializedMethod.current) {
      hasInitializedMethod.current = true;
      if (
        rec.verification_method === "combined_id_card" ||
        rec.status === "pending_admin_review" ||
        rec.status === "rejected"
      ) {
        setActiveMethod("id_card_upload");
      }
    }
  }, []);

  const loadVerification = useCallback(async () => {
    setLoading(true);
    try {
      const { record: rec, auditLogs: logs } = await loadMyVerification(
        effectiveUserId,
        profile?.full_name
      );
      setRecord(rec);
      setAuditLogs(logs);
      syncFormFromRecord(rec);
      if (rec?.id_card_url) {
        const signed = await resolveIdCardPreviewUrl(rec.id_card_url);
        setSignedIdPreviewUrl(signed);
      } else {
        setSignedIdPreviewUrl(null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load verification status");
    } finally {
      setLoading(false);
    }
  }, [effectiveUserId, profile?.full_name, syncFormFromRecord]);

  useEffect(() => {
    void loadVerification();
  }, [loadVerification]);

  const showSchoolSelect = requiresSchoolSelection(batchYear, semester);
  const schoolOptions = getAcademicSchoolOptions(batchYear, semester);
  const departmentOptions = getDepartmentsForAcademicSelection(batchYear, semester, academicSchool);

  const handleBatchYearChange = (nextYear: string) => {
    setBatchYear(nextYear);
    if (!requiresSchoolSelection(nextYear, semester)) {
      setAcademicSchool("");
    }
  };

  const handleSemesterChange = (nextSemester: string) => {
    setSemester(nextSemester);
    if (!requiresSchoolSelection(batchYear, nextSemester)) {
      setAcademicSchool("");
    }
  };

  const handleAcademicSchoolChange = (nextSchool: string) => {
    setAcademicSchool(nextSchool);
    const allowedDepts = getDepartmentsForAcademicSelection(batchYear, semester, nextSchool);
    if (department && !allowedDepts.includes(department)) {
      setDepartment("");
    }
  };

  const handleAutomatedLookup = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error("Enter your official full name as listed by ASTU.");
      return;
    }
    if (showSchoolSelect && !academicSchool) {
      toast.error("Select your 2nd year, 1st semester Engineering School first.");
      return;
    }

    setAutoOutcome(null);
    setRunningAuto(true);
    const previousRecord = record;

    try {
      const result = await runAutomatedPortalLookup({
        userId: effectiveUserId,
        fullName,
        department: department || null,
        batchYear: batchYear || null,
        semester: semester || null,
        academicSchool: showSchoolSelect ? academicSchool || null : null,
        studentId: studentId || null,
      });

      if (result.record) {
        setRecord(result.record);
        syncFormFromRecord(result.record);
      } else if (previousRecord) {
        setRecord({ ...previousRecord, status: result.status });
      }
      setAuditLogs(result.auditLogs);

      if (result.status === "automatically_verified") {
        setAutoOutcome({ kind: "unique_match", message: result.message });
        toast.success(result.message);
        await refreshProfile().catch(() => {});
      } else {
        setAutoOutcome({ kind: result.outcomeKind, message: result.message });
        toast.info(result.message);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Automated enrollment check failed.";
      setAutoOutcome({ kind: "unavailable", message: msg });
      toast.error(msg);
    } finally {
      setRunningAuto(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const { storagePath, previewUrl } = await uploadStudentIdCard(effectiveUserId, file);
      setIdCardStoragePath(storagePath);
      setSignedIdPreviewUrl(previewUrl);

      const ocr = await extractBrowserOcrText(file);
      if (ocr.studentId || ocr.department || ocr.rawText) {
        setExtractedMeta(ocr);
        if (ocr.rawText) setOcrTextInput(ocr.rawText);
        if (!studentId && ocr.studentId) setStudentId(ocr.studentId);
        if (!department && ocr.department && (!showSchoolSelect || departmentOptions.includes(ocr.department))) {
          setDepartment(ocr.department);
        }
        toast.success("ID card uploaded and scanned for ASTU details.");
      } else {
        toast.success("ID card uploaded to private storage.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload Student ID card");
    } finally {
      setUploadingFile(false);
    }
  };

  const handleParseOcrText = () => {
    if (!ocrTextInput.trim()) {
      toast.error("Paste or enter printed text from your ID card first.");
      return;
    }
    const parsed = extractIdMetadataFromText(ocrTextInput, ASTU_DEPARTMENTS);
    setExtractedMeta({
      ...parsed,
      rawText: ocrTextInput.trim(),
    });
    if (!studentId && parsed.studentId) setStudentId(parsed.studentId);
    if (!department && parsed.department && (!showSchoolSelect || departmentOptions.includes(parsed.department))) {
      setDepartment(parsed.department);
    }
    toast.success(
      parsed.studentId
        ? `Extracted ${parsed.studentId}${parsed.department ? ` · ${parsed.department}` : ""}`
        : "Scanned text saved for administrator consistency review."
    );
  };

  const handleSubmitIdVerification = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error("Please enter your official full name.");
      return;
    }
    if (showSchoolSelect && !academicSchool) {
      toast.error("Select your 2nd year, 1st semester Engineering School first.");
      return;
    }

    const parsedId = validateAstuStudentId(studentId);
    if (!parsedId.valid) {
      toast.error(parsedId.error || "Please enter a valid ASTU Student ID (e.g. UGR/12345/15).");
      return;
    }

    if (!idCardStoragePath) {
      toast.error("Please upload an image or PDF of your physical ASTU Student ID card.");
      return;
    }

    setSubmittingId(true);
    try {
      const { record: updated, auditLogs: logs } = await submitIdCardVerification({
        userId: effectiveUserId,
        fullName,
        studentId: parsedId.normalized,
        department: department || null,
        batchYear: batchYear || null,
        semester: semester || null,
        academicSchool: showSchoolSelect ? academicSchool || null : null,
        idCardStoragePath,
        ocrExtracted: extractedMeta,
      });
      setRecord(updated);
      setAuditLogs(logs);
      toast.success("Student ID card submitted for administrator review.");
      await refreshProfile().catch(() => {});
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit ID card verification");
    } finally {
      setSubmittingId(false);
    }
  };

  const currentStatus: VerificationStatus = record?.status ?? "unverified";
  const displayStatus: VerificationStatus = runningAuto ? "pending_automated" : currentStatus;
  const cfg = STATUS_CONFIG[displayStatus] || STATUS_CONFIG.unverified;
  const StatusIcon = cfg.icon;
  const workflowSteps = VERIFICATION_STEPS_BY_METHOD[activeMethod];
  const progress = getVerificationProgress(displayStatus, activeMethod);
  const parsedId = studentId.trim() ? validateAstuStudentId(studentId) : null;
  const consistency = checkConsistency(
    {
      fullName: fullName.trim() || record?.full_name || "",
      studentId: studentId || null,
      department: department || null,
    },
    extractedMeta || record?.matched_record
      ? {
          officialFullName: record?.matched_record?.officialFullName,
          studentId: extractedMeta?.studentId,
          department: extractedMeta?.department ?? record?.matched_record?.department,
        }
      : null
  );

  const isFullyVerified = progress.isVerified;

  const sharedAcademicFields = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="ver-fullname" className="text-xs font-body font-medium">
          Official Full Name *
        </Label>
        <Input
          id="ver-fullname"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="e.g. Yusuf Mohammed Kedir"
          required
          className="h-9 text-sm font-body"
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-body font-medium">Class Year / Batch</Label>
        <Select value={batchYear || undefined} onValueChange={handleBatchYearChange}>
          <SelectTrigger className="h-9 text-xs font-body" aria-label="Class year">
            <SelectValue placeholder="Choose class year" />
          </SelectTrigger>
          <SelectContent>
            {CLASS_YEARS.map((y) => (
              <SelectItem key={y} value={y}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-body font-medium">Semester</Label>
        <Select value={semester || undefined} onValueChange={handleSemesterChange}>
          <SelectTrigger className="h-9 text-xs font-body" aria-label="Semester">
            <SelectValue placeholder="Choose semester" />
          </SelectTrigger>
          <SelectContent>
            {SEMESTERS.map((sem) => (
              <SelectItem key={sem} value={sem}>
                {sem}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {showSchoolSelect && (
        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs font-body font-medium text-primary">
            Academic School (2nd Year, 1st Semester) *
          </Label>
          <Select value={academicSchool || undefined} onValueChange={handleAcademicSchoolChange}>
            <SelectTrigger className="h-9 text-xs font-body" aria-label="Academic school">
              <SelectValue placeholder="Select your Engineering School before choosing a department" />
            </SelectTrigger>
            <SelectContent>
              {schoolOptions.map((school) => (
                <SelectItem key={school} value={school}>
                  {school}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-1.5 sm:col-span-2">
        <Label className="text-xs font-body font-medium">
          Academic Department / Program
        </Label>
        <Select
          value={department || undefined}
          onValueChange={setDepartment}
          disabled={showSchoolSelect && !academicSchool}
        >
          <SelectTrigger className="h-9 text-xs font-body" aria-label="Department">
            <SelectValue
              placeholder={
                showSchoolSelect && !academicSchool
                  ? "Select your Academic School first"
                  : "Choose department"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {departmentOptions.map((d) => (
              <SelectItem key={d} value={d}>
                {d}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  const studentContent = (
    <div className="space-y-4">
      {/* Compact Status + Progress Card */}
      <section className={cn("rounded-xl border p-4 space-y-3", cfg.colorClass)}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-background/85 flex items-center justify-center shrink-0 border border-border/50">
              <StatusIcon className={cn("h-4 w-4", runningAuto && "animate-spin")} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-body opacity-80">
                Status · Attempt #{Math.max(1, record?.attempt_count ?? 1)}
              </p>
              <h2 className="font-display text-base sm:text-lg font-bold leading-tight truncate">
                {cfg.label}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-body font-semibold tabular-nums shrink-0">
            <span>{progress.percent}% complete</span>
            {record?.verified_at && (
              <>
                <span aria-hidden="true">·</span>
                <span>{new Date(record.verified_at).toLocaleDateString()}</span>
              </>
            )}
          </div>
        </div>

        <p className="font-body text-xs leading-relaxed opacity-90">{cfg.description}</p>

        <div className="space-y-2">
          <Progress value={progress.percent} className="h-1.5 bg-background/60" />
          <div
            className={cn(
              "grid gap-2 text-[11px] font-body",
              workflowSteps.length === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"
            )}
          >
            {workflowSteps.map((step, idx) => {
              const done = idx < progress.stepIndex || (progress.isVerified && idx < workflowSteps.length);
              const active = idx === progress.stepIndex && !progress.isVerified;
              return (
                <div
                  key={step.id}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-2 py-1 bg-background/55 border border-border/40",
                    done && "font-semibold",
                    active && "ring-1 ring-current"
                  )}
                >
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <span className="h-3.5 w-3.5 rounded-full border border-current text-[9px] flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                  )}
                  <span className="truncate">{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {record?.matched_record && (
          <div className="rounded-lg bg-background/80 border border-border p-3 flex flex-col sm:flex-row sm:items-center gap-3 text-xs font-body text-foreground">
            {record.portal_photo_url && (
              <img
                src={record.portal_photo_url}
                alt={`Official photo for ${record.matched_record.officialFullName}`}
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-md object-cover border border-border shrink-0"
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1 flex-1">
              <div>
                <span className="text-muted-foreground">Official Name: </span>
                <span className="font-semibold">{record.matched_record.officialFullName}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Program: </span>
                <span className="font-semibold">{record.matched_record.department}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Admission Year: </span>
                <span className="font-semibold tabular-nums">{record.matched_record.admissionYear}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Enrollment: </span>
                <span className="font-semibold capitalize">{record.matched_record.enrollmentStatus}</span>
              </div>
            </div>
          </div>
        )}

        {(record?.rejection_reason || record?.admin_notes) && (
          <div className="rounded-lg bg-background/85 border border-border p-3 text-xs font-body text-foreground space-y-0.5">
            <p className="font-semibold flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
              Reviewer Feedback
            </p>
            <p>{record.rejection_reason || record.admin_notes}</p>
          </div>
        )}
      </section>

      {/* Two Independent Verification Method Options */}
      <div
        role="tablist"
        aria-label="Choose verification method"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeMethod === "automated_lookup"}
          onClick={() => setActiveMethod("automated_lookup")}
          className={cn(
            "text-left rounded-xl border p-3.5 transition-all flex items-start gap-3",
            activeMethod === "automated_lookup"
              ? "border-primary bg-primary/5 ring-1 ring-primary/40"
              : "border-border bg-card hover:bg-secondary/40"
          )}
        >
          <div
            className={cn(
              "h-9 w-9 rounded-lg flex items-center justify-center shrink-0 border",
              activeMethod === "automated_lookup"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-secondary/60 text-muted-foreground border-border"
            )}
          >
            <SearchCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-body font-semibold text-primary">
              Option 1 · Instant Check
            </p>
            <h3 className="font-display text-sm font-bold leading-snug">
              Automatic Enrollment Verification
            </h3>
            <p className="font-body text-xs text-muted-foreground mt-0.5">
              Verify via ASTU record lookup using full name and academic info.
            </p>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeMethod === "id_card_upload"}
          onClick={() => setActiveMethod("id_card_upload")}
          className={cn(
            "text-left rounded-xl border p-3.5 transition-all flex items-start gap-3",
            activeMethod === "id_card_upload"
              ? "border-primary bg-primary/5 ring-1 ring-primary/40"
              : "border-border bg-card hover:bg-secondary/40"
          )}
        >
          <div
            className={cn(
              "h-9 w-9 rounded-lg flex items-center justify-center shrink-0 border",
              activeMethod === "id_card_upload"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-secondary/60 text-muted-foreground border-border"
            )}
          >
            <IdCard className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-body font-semibold text-primary">
              Option 2 · Document Review
            </p>
            <h3 className="font-display text-sm font-bold leading-snug">
              Student ID Card Upload Verification
            </h3>
            <p className="font-body text-xs text-muted-foreground mt-0.5">
              Submit your ASTU ID number and ID card directly for admin review.
            </p>
          </div>
        </button>
      </div>

      {/* Only Render Selected Method Panel */}
      {activeMethod === "automated_lookup" ? (
        <section
          role="tabpanel"
          aria-label="Automatic Enrollment Verification"
          className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold">
                Automatic Enrollment Verification
              </h3>
              <p className="font-body text-xs text-muted-foreground">
                No Student ID upload required when your enrollment matches uniquely.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-body text-muted-foreground shrink-0">
              <LockKeyhole className="h-3.5 w-3.5 shrink-0" />
              <span>No portal password ever requested</span>
            </div>
          </div>

          {autoOutcome && autoOutcome.kind !== "unique_match" && (
            <div
              role="status"
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-body"
            >
              <div className="space-y-0.5">
                <p className="font-semibold text-amber-800 dark:text-amber-300">
                  {autoOutcome.kind === "ambiguous"
                    ? "Multiple matching student records"
                    : autoOutcome.kind === "unavailable"
                      ? "Automatic lookup unavailable"
                      : "No unique match found"}
                </p>
                <p className="text-foreground/90">{autoOutcome.message}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setActiveMethod("id_card_upload")}
                className="h-8 text-xs shrink-0"
              >
                Switch to Student ID Card Upload
              </Button>
            </div>
          )}

          <form onSubmit={handleAutomatedLookup} className="space-y-4">
            {sharedAcademicFields}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              <Button
                type="submit"
                disabled={runningAuto || isFullyVerified}
                className="flex-1 h-10 text-xs sm:text-sm font-body font-semibold gap-2"
              >
                {runningAuto ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Checking Enrollment…
                  </>
                ) : isFullyVerified ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" /> Enrollment Confirmed
                  </>
                ) : (
                  <>
                    <SearchCheck className="h-4 w-4" /> Verify Enrollment Automatically
                  </>
                )}
              </Button>
              {!isFullyVerified && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setActiveMethod("id_card_upload")}
                  className="h-10 text-xs font-body"
                >
                  Use ID Card Upload instead
                </Button>
              )}
            </div>
          </form>
        </section>
      ) : (
        <section
          role="tabpanel"
          aria-label="Student ID Card Upload Verification"
          className={cn(
            "rounded-xl border bg-card p-4 sm:p-5 space-y-4 transition-colors",
            progress.isRejected ? "border-amber-500/60" : "border-border"
          )}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold">
                Student ID Card Upload Verification
              </h3>
              <p className="font-body text-xs text-muted-foreground">
                Standalone verification — no automatic portal lookup required first.
              </p>
            </div>
            {progress.isRejected && (
              <span className="text-xs font-body font-semibold text-destructive dark:text-red-400 flex items-center gap-1 shrink-0">
                <RefreshCw className="h-3.5 w-3.5" /> Resubmission Ready
              </span>
            )}
          </div>

          <form onSubmit={handleSubmitIdVerification} className="space-y-4">
            {sharedAcademicFields}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1 border-t border-border/70">
              <div className="space-y-1.5">
                <Label htmlFor="ver-studentid" className="text-xs font-body font-medium">
                  ASTU Student ID Number *
                </Label>
                <Input
                  id="ver-studentid"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="UGR/25412/14"
                  className="h-9 text-sm font-body uppercase tabular-nums"
                />
                {parsedId && (
                  <p
                    className={cn(
                      "text-[11px] font-body",
                      parsedId.valid
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    )}
                  >
                    {parsedId.valid
                      ? `Format valid · ${parsedId.admissionYearLabel}`
                      : parsedId.error}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ver-idfile" className="text-xs font-body font-medium">
                  Physical ASTU Student ID Card (Photo or PDF) *
                </Label>
                <Input
                  id="ver-idfile"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileUpload}
                  disabled={uploadingFile}
                  aria-label="Upload Student ID Card"
                  className="h-9 text-xs file:mr-2.5 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-primary-foreground"
                />
                {uploadingFile && (
                  <p className="text-[11px] font-body text-muted-foreground">Uploading securely…</p>
                )}
                {idCardStoragePath && !uploadingFile && (
                  <div className="flex items-center gap-3 text-[11px] font-body text-emerald-600 dark:text-emerald-400">
                    <span className="flex items-center gap-1">
                      <FileCheck className="h-3.5 w-3.5" /> ID attached
                    </span>
                    {signedIdPreviewUrl && (
                      <a
                        href={signedIdPreviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline text-primary"
                      >
                        Preview <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            <details className="rounded-lg border border-border bg-secondary/25 px-3.5 py-2.5">
              <summary className="cursor-pointer list-none flex items-center justify-between text-xs font-body font-medium select-none">
                <span className="flex items-center gap-1.5">
                  <ScanText className="h-3.5 w-3.5 text-primary" />
                  Optional ID Card Text Cross-Check (OCR / Printed Text)
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </summary>
              <div className="pt-2.5 space-y-2">
                <div className="flex items-center justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleParseOcrText}
                    className="h-7 text-[11px] px-2.5"
                  >
                    Extract &amp; Compare
                  </Button>
                </div>
                <Textarea
                  id="ver-ocr-text"
                  value={ocrTextInput}
                  onChange={(e) => setOcrTextInput(e.target.value)}
                  rows={2}
                  placeholder="Optional: paste printed text from your ID card (e.g. UGR/25412/14 Computer Science & Engineering)."
                  className="text-xs font-body resize-none"
                />
                {(extractedMeta?.studentId || extractedMeta?.department) && (
                  <div className="text-[11px] font-body space-y-1">
                    <p className="text-muted-foreground">
                      Extracted: {extractedMeta.studentId || "No ID detected"} ·{" "}
                      {extractedMeta.department || "No department detected"}
                    </p>
                    {consistency.mismatches.map((msg) => (
                      <p key={msg} className="text-amber-600 dark:text-amber-400">
                        {msg}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </details>

            <Button
              type="submit"
              disabled={submittingId || uploadingFile}
              className="w-full h-10 text-xs sm:text-sm font-body font-semibold"
            >
              {submittingId ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Submitting ID Card…
                </>
              ) : progress.isRejected || currentStatus === "pending_admin_review" ? (
                "Resubmit ID Card for Administrator Review"
              ) : (
                "Submit ID Card for Administrator Review"
              )}
            </Button>
          </form>
        </section>
      )}

      {/* Compact Collapsible Verification History */}
      <details className="rounded-xl border border-border bg-card px-4 py-3">
        <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-display font-bold select-none">
          <span className="flex items-center gap-2">
            <History className="h-4 w-4 text-primary" /> Verification History &amp; Audit Log
          </span>
          <span className="text-xs font-body font-normal text-muted-foreground tabular-nums">
            {auditLogs.length} {auditLogs.length === 1 ? "event" : "events"}
          </span>
        </summary>
        <div className="pt-3 mt-2.5 border-t border-border">
          {auditLogs.length === 0 ? (
            <p className="text-xs font-body text-muted-foreground">
              No verification events recorded yet. Status changes and reviewer actions will appear here.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {auditLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs font-body"
                >
                  <div className="space-y-0.5">
                    <p className="font-medium text-foreground">
                      {(entry.previous_status || "initial").replace(/_/g, " ")} →{" "}
                      <span className="text-primary font-semibold">{entry.new_status.replace(/_/g, " ")}</span>
                    </p>
                    {entry.notes && <p className="text-muted-foreground">{entry.notes}</p>}
                  </div>
                  <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                    {new Date(entry.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </details>
    </div>
  );

  return (
    <AppLayout>
      <SEO
        title="Student Verification — ASTU Muslim Jemea"
        description="Verify your enrollment as an ASTU student using automatic enrollment check or ASTU Student ID card review."
        path="/verification"
      />

      <div className="max-w-3xl mx-auto px-4 py-5 sm:py-6 space-y-4">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
          <div className="space-y-0.5">
            <p className="text-xs font-body font-semibold text-primary">
              ASTU Student Identity
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Enrollment &amp; ID Verification
            </h1>
            <p className="font-body text-xs sm:text-sm text-muted-foreground">
              Verify automatically with your ASTU details or submit your Student ID card directly.
            </p>
          </div>
          {isAdmin && (
            <Button asChild variant="outline" size="sm" className="h-8 text-xs shrink-0">
              <Link to="/admin">Open Full Admin Console</Link>
            </Button>
          )}
        </header>

        {loading ? (
          <div className="flex justify-center py-16" aria-busy="true">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : isAdminOrAmir ? (
          <Tabs defaultValue="my-verification" className="w-full">
            <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-2 mb-3">
              <TabsTrigger value="my-verification" className="text-xs font-body">
                My Verification
              </TabsTrigger>
              <TabsTrigger value="admin-queue" className="text-xs font-body">
                Administrator Review Queue
              </TabsTrigger>
            </TabsList>
            <TabsContent value="my-verification">{studentContent}</TabsContent>
            <TabsContent value="admin-queue">
              <VerificationManager />
            </TabsContent>
          </Tabs>
        ) : (
          studentContent
        )}
      </div>
    </AppLayout>
  );
}

export default StudentVerificationPage;

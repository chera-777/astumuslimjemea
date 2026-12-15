import { useCallback, useEffect, useState } from "react";
import { NaturePageHeader } from "@/components/layout/NaturePageHeader";
import { AppLayout } from "@/components/layout/AppLayout";
import { SEO } from "@/components/SEO";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { motion } from "framer-motion";
import {
  BookOpen, Users, Calendar, FileText, Award,
  Clock, MapPin, Library, PenTool, Brain, Target, Check
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchAcademicPrograms,
  PORTAL_DATA_SYNC_EVENT,
  type AcademicProgramItem,
} from "@/lib/portalDataStore";
import { toast } from "sonner";
import eventMath from "@/assets/event-math.jpg";
import eventCoding from "@/assets/event-coding.jpg";
import eventTafsir from "@/assets/event-tafsir.jpg";

const myStats = [
  { label: "GPA", value: "3.8", icon: Award, color: "text-gold" },
  { label: "Completed Courses", value: "12", icon: BookOpen, color: "text-primary" },
  { label: "Tutoring Hours", value: "48h", icon: Clock, color: "text-blue" },
  { label: "Goals Hit", value: "85%", icon: Target, color: "text-green" },
];

const subjectImages: Record<string, string> = {
  Mathematics: eventMath,
  "Computer Science": eventCoding,
  "Islamic Studies": eventTafsir,
};

const Academic = () => {
  const { profile } = useAuth();
  const [programs, setPrograms] = useState<AcademicProgramItem[]>([]);
  const [joinedIds, setJoinedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("astu:joined_academic");
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const loadAcademic = useCallback(async () => {
    const rows = await fetchAcademicPrograms(profile?.university_id);
    setPrograms(rows);
  }, [profile?.university_id]);

  useEffect(() => {
    void loadAcademic();
    const onSync = (e: Event) => {
      const scope = (e as CustomEvent<{ scope?: string }>).detail?.scope;
      if (!scope || scope === "academic") void loadAcademic();
    };
    window.addEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
    return () => window.removeEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
  }, [loadAcademic]);

  const userDivision = profile?.gender === "female" ? "sisters" : profile?.gender === "male" ? "brothers" : null;
  const visible = programs.filter(
    (p) => !userDivision || p.division === "both" || p.division === userDivision
  );

  const tutoringSessions = visible.filter((p) => p.kind === "tutoring");
  const studyMaterials = visible.filter((p) => p.kind === "material");
  const exams = visible.filter((p) => p.kind === "exam");
  const mentors = visible.filter((p) => p.kind === "mentor");

  const toggleJoin = (item: AcademicProgramItem) => {
    const exists = joinedIds.includes(item.id);
    const next = exists ? joinedIds.filter((id) => id !== item.id) : [...joinedIds, item.id];
    setJoinedIds(next);
    try {
      localStorage.setItem("astu:joined_academic", JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    toast.success(exists ? `Left ${item.title}` : `Registered for ${item.title}`);
  };

  return (
    <AppLayout>
      <SEO title="Academic Support — Tutoring & Study Materials" description="Access tutoring sessions, study materials, exam schedules, and academic support." path="/academic" />
      <div className="w-full max-w-5xl mx-auto p-3 md:p-5 space-y-4 overflow-x-hidden">
        <NaturePageHeader title="Academic Support" subtitle="Tutoring, study materials, and academic mentorship">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
            {myStats.map((s) => (
              <motion.div
                key={s.label}
                whileHover={{ y: -2, scale: 1.04 }}
                className="py-3 text-center"
              >
                <s.icon className={`h-4 w-4 mx-auto ${s.color}`} />
                <p className={`font-display text-base font-bold mt-1 ${s.color}`}>{s.value}</p>
                <p className="font-body text-xs text-muted-foreground leading-relaxed">{s.label}</p>
              </motion.div>
            ))}
          </div>
        </NaturePageHeader>

        <Tabs defaultValue="tutoring" className="w-full">
          <TabsList className="w-full flex overflow-x-auto scrollbar-hide h-auto bg-secondary/50 justify-start">
            <TabsTrigger value="tutoring" className="font-body text-xs py-2 px-3 shrink-0">📚 Tutoring ({tutoringSessions.length})</TabsTrigger>
            <TabsTrigger value="materials" className="font-body text-xs py-2 px-3 shrink-0">📄 Materials ({studyMaterials.length})</TabsTrigger>
            <TabsTrigger value="exams" className="font-body text-xs py-2 px-3 shrink-0">📅 Exams ({exams.length})</TabsTrigger>
            <TabsTrigger value="mentors" className="font-body text-xs py-2 px-3 shrink-0">🧑‍🏫 Mentors ({mentors.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="tutoring" className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-5">
            {tutoringSessions.map((t) => {
              const joined = joinedIds.includes(t.id);
              const img = subjectImages[t.subject] || eventMath;
              return (
                <Card key={t.id} className="overflow-hidden border-border/60 hover:shadow-glow transition-all group">
                  <div className="flex flex-col">
                    <div className="relative aspect-[16/9] shrink-0 overflow-hidden">
                      <img src={img} alt={t.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    </div>
                    <CardContent className="p-5 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <Badge variant="outline" className="text-xs">{t.level_label || "All"}</Badge>
                        <Badge variant="secondary" className="text-[10px]">{t.subject}</Badge>
                      </div>
                      <p className="font-display text-xl font-bold leading-tight">{t.title}</p>
                      <p className="font-body text-sm text-muted-foreground mt-2">{t.instructor}</p>
                      <div className="flex flex-wrap gap-x-2 gap-y-1 mt-1.5">
                        <span className="text-xs text-primary flex items-center gap-1"><Clock className="h-3 w-3" />{t.schedule_label}</span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{t.location}</span>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <span className="font-body text-xs text-muted-foreground"><Users className="h-3 w-3 inline mr-1" />{t.spots_label || "Open"}</span>
                        <Button
                          variant={joined ? "outline" : "nature"}
                          size="sm"
                          className="h-10 text-xs"
                          onClick={() => toggleJoin(t)}
                        >
                          {joined ? <><Check className="h-3.5 w-3.5 mr-1" /> Joined</> : "Join"}
                        </Button>
                      </div>
                    </CardContent>
                  </div>
                </Card>
              );
            })}
          </TabsContent>

          <TabsContent value="materials" className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {studyMaterials.map((m) => (
              <Card
                key={m.id}
                className="hover:shadow-glow transition-all cursor-pointer"
                onClick={() => toast.success(`Opened ${m.title} (${m.subject})`)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center">
                      {m.subject.includes("Math") ? (
                        <PenTool className="h-4 w-4 text-blue" />
                      ) : m.subject.includes("Islamic") ? (
                        <Library className="h-4 w-4 text-primary" />
                      ) : (
                        <FileText className="h-4 w-4 text-purple" />
                      )}
                    </div>
                    <Badge variant="outline" className="text-[10px]">{m.pages_count || 24}p</Badge>
                  </div>
                  <p className="font-display text-sm font-bold leading-tight">{m.title}</p>
                  <p className="font-body text-xs text-muted-foreground mt-0.5">{m.subject} · {m.instructor}</p>
                  <p className="font-body text-[10px] text-muted-foreground mt-1.5">⬇ {m.downloads_count} downloads</p>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="exams" className="mt-3 space-y-2">
            {exams.map((e) => (
              <Card key={e.id} className="border-l-4 border-l-primary">
                <CardContent className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold truncate">{e.title}</p>
                    <div className="flex flex-wrap gap-x-3 mt-1">
                      <span className="text-[11px] text-muted-foreground flex items-center gap-1"><Calendar className="h-3 w-3" />{e.schedule_label}</span>
                      <span className="text-[11px] text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{e.location}</span>
                    </div>
                  </div>
                  <Badge className="text-[10px] shrink-0 capitalize">{e.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="mentors" className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mentors.map((m) => (
              <Card key={m.id} className="hover:shadow-glow transition-all">
                <CardContent className="p-4 text-center">
                  <div className="w-12 h-12 rounded-full gradient-teal mx-auto flex items-center justify-center mb-2">
                    <Brain className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <p className="font-display text-sm font-bold">{m.title}</p>
                  <p className="font-body text-xs text-muted-foreground">{m.subject} · {m.level_label}</p>
                  <p className="font-body text-[11px] text-primary mt-1">{m.instructor}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs mt-2.5 w-full"
                    onClick={() => toast.success(`Mentorship request noted for ${m.title} (${m.schedule_label || "By appointment"})`)}
                  >
                    Request Mentorship
                  </Button>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default Academic;

import { NaturePageHeader } from "@/components/layout/NaturePageHeader";
import { AppLayout } from "@/components/layout/AppLayout";
import { SEO } from "@/components/SEO";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import {
  Calendar, Package, Brain, DollarSign, Megaphone, BookOpen,
  Home, Shield, Newspaper, Briefcase, Bus, Stethoscope, BarChart3, Users, ChevronRight, MapPin
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import {
  createWelfareItem,
  fetchWelfareItems,
  PORTAL_DATA_SYNC_EVENT,
  type WelfareItemRow,
} from "@/lib/portalDataStore";
import { toast } from "sonner";

type Service = {
  slug: string; icon: typeof Calendar; title: string; desc: string; color: string;
  details: string; actions: string[]; linkTo?: string;
};

const services: Service[] = [
  { slug: "schedule", icon: Calendar, title: "Academic Scheduling", desc: "Class timetables & exam reminders", color: "from-blue/30",
    details: "View today's lectures, upcoming exams, and assignment due dates synced from the Academic Sector.",
    actions: ["Open Academic Portal"], linkTo: "/academic" },
  { slug: "lost-found", icon: Package, title: "Lost & Found", desc: "Campus-wide item recovery", color: "from-teal/30",
    details: "Browse found items or report a lost/found item to the Social Sector desk.",
    actions: ["Report Lost or Found Item"] },
  { slug: "wellbeing", icon: Brain, title: "Mental Well-Being", desc: "Peer mentoring & support", color: "from-purple/30",
    details: "Confidential sessions with trained peer mentors from the Social & Welfare teams.",
    actions: ["Request Peer Support"] },
  { slug: "aid", icon: DollarSign, title: "Financial Aid", desc: "Scholarships & tracking", color: "from-green/30",
    details: "Apply for need-based scholarships or meal card subsidies via Financial Sector.",
    actions: ["Submit Aid Request"], linkTo: "/donations" },
  { slug: "grievance", icon: Megaphone, title: "Grievance Reporting", desc: "Submit & track complaints", color: "from-purple/30",
    details: "File academic, administrative, or facility complaints directly to the Committee.",
    actions: ["Submit Grievance"] },
  { slug: "library", icon: BookOpen, title: "Library Access", desc: "Digital academic materials", color: "from-primary/30",
    details: "Access kitabs, past exam papers, and reference materials curated by Qira'at and Academic teams.",
    actions: ["Open Islamic Library"], linkTo: "/resources" },
  { slug: "housing", icon: Home, title: "Housing & Café", desc: "Meal cards & dorm notices", color: "from-gold/30",
    details: "Check Ramadan meal card eligibility and dormitory announcements.",
    actions: ["Open Ramadan Meal Card"], linkTo: "/ramadan" },
  { slug: "safety", icon: Shield, title: "Safety Reporting", desc: "Confidential safety reports", color: "from-purple/30",
    details: "Report safety or privacy concerns directly to the Oversight Committee.",
    actions: ["Submit Confidential Report"] },
  { slug: "news", icon: Newspaper, title: "Campus News", desc: "Latest updates", color: "from-blue/30",
    details: "Centralised announcements from Amir Sectors and Committee leadership.",
    actions: ["Read Campus News"], linkTo: "/news" },
  { slug: "career", icon: Briefcase, title: "Career Services", desc: "Internships & jobs", color: "from-teal/30",
    details: "CV workshops and senior mentorship opportunities.",
    actions: ["Request Mentorship"] },
  { slug: "transport", icon: Bus, title: "Transportation", desc: "Bus & shuttle schedules", color: "from-blue/30",
    details: "Shuttle and transit coordination updates for campus events.",
    actions: ["Submit Transport Inquiry"] },
  { slug: "health", icon: Stethoscope, title: "Health Services", desc: "Clinic & appointments", color: "from-purple/30",
    details: "Request campus clinic accompaniment or welfare assistance.",
    actions: ["Request Welfare Assistance"] },
  { slug: "grades", icon: BarChart3, title: "Grade Tracking", desc: "Exam results & tutoring", color: "from-purple/30",
    details: "Connect with Academic Sector tutors for targeted exam improvement.",
    actions: ["Open Tutoring Portal"], linkTo: "/academic" },
  { slug: "union", icon: Users, title: "Student Union", desc: "Governance & elections", color: "from-teal/30",
    details: "Participate in verified sector elections and read committee decisions.",
    actions: ["Open Governance"], linkTo: "/governance" },
];

const Services = () => {
  const { user, profile } = useAuth();
  const [active, setActive] = useState<Service | null>(null);
  const [welfareItems, setWelfareItems] = useState<WelfareItemRow[]>([]);
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [location, setLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadWelfare = useCallback(async () => {
    const rows = await fetchWelfareItems(profile?.university_id);
    setWelfareItems(rows);
  }, [profile?.university_id]);

  useEffect(() => {
    void loadWelfare();
    const onSync = (e: Event) => {
      const scope = (e as CustomEvent<{ scope?: string }>).detail?.scope;
      if (!scope || scope === "welfare") void loadWelfare();
    };
    window.addEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
    return () => window.removeEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
  }, [loadWelfare]);

  const lostFoundList = welfareItems.filter((w) => w.kind === "lost_found");
  const programsList = welfareItems.filter((w) => w.kind !== "lost_found");

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !subject.trim() || !details.trim()) {
      toast.error("Please fill out both subject and details.");
      return;
    }
    setSubmitting(true);
    try {
      if (active.slug === "lost-found") {
        await createWelfareItem({
          universityId: profile?.university_id || "astu",
          kind: "lost_found",
          division: profile?.gender === "female" ? "sisters" : "brothers",
          title: subject.trim(),
          description: details.trim(),
          location: location.trim() || "ASTU Campus",
          schedule_label: "Reported today",
          status: "open",
          createdBy: user?.id ?? null,
        });
        toast.success("Item posted to Social Sector Lost & Found.");
      } else if (isSupabaseConfigured && user && profile?.university_id) {
        const { error } = await supabase.from("service_requests").insert({
          university_id: profile.university_id,
          user_id: user.id,
          service: active.slug,
          kind: active.slug === "grievance" || active.slug === "safety" ? "grievance" : "service",
          subject: subject.trim(),
          details: details.trim(),
          location: location.trim() || null,
          status: "pending",
        });
        if (error) throw error;
        toast.success("Submitted to the Committee & Welfare team.");
      } else {
        toast.success("Request logged for Committee review.");
      }
      setSubject("");
      setDetails("");
      setLocation("");
      setActive(null);
      void loadWelfare();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <SEO title="Services — ASTU Muslim Jemea" description="Browse community services available to ASTU Muslim members." path="/services" />
      <div className="p-3 md:p-5 space-y-4 max-w-6xl mx-auto">
        <NaturePageHeader title="University Services" subtitle="Campus life, learning, and student support" />

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
          {services.map((s, i) => (
            <motion.div key={s.slug} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
              <Button
                variant="outline"
                onClick={() => setActive(s)}
                className="block w-full h-full min-h-48 whitespace-normal text-left p-5 bg-card border-border/60 hover:bg-secondary/60 hover:text-foreground hover:border-primary/40 shadow-leaf"
              >
                <div className="flex h-full flex-col gap-3">
                  <div className="w-11 h-11 rounded-lg bg-primary/10 flex items-center justify-center">
                    <s.icon className="h-5 w-5 text-primary" />
                  </div>
                  <p className="font-display text-lg font-bold leading-tight break-words">{s.title}</p>
                  <p className="font-body text-xs text-muted-foreground leading-relaxed">{s.desc}</p>
                  <div className="flex items-center justify-end mt-auto">
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              </Button>
            </motion.div>
          ))}
        </div>

        {/* Live Lost & Found + Social Programs feed */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <Card>
            <CardContent className="p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold">Lost & Found Board (Social Sector)</h3>
                <Badge variant="outline" className="text-[10px]">{lostFoundList.length} items</Badge>
              </div>
              {lostFoundList.slice(0, 4).map((item) => (
                <div key={item.id} className="p-2.5 rounded-lg bg-secondary/60 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-body text-xs font-semibold truncate">{item.title}</p>
                    <p className="font-body text-[11px] text-muted-foreground line-clamp-1">{item.description}</p>
                    <span className="text-[10px] text-primary flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3 w-3" /> {item.location}
                    </span>
                  </div>
                  <Badge variant={item.status === "recovered" ? "secondary" : "default"} className="text-[9px] capitalize shrink-0">
                    {item.status}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold">Welfare & Halal Community Programs</h3>
                <Badge variant="outline" className="text-[10px]">{programsList.length} active</Badge>
              </div>
              {programsList.slice(0, 4).map((item) => (
                <div key={item.id} className="p-2.5 rounded-lg bg-secondary/60 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-body text-xs font-semibold truncate">{item.title}</p>
                    <p className="font-body text-[11px] text-muted-foreground line-clamp-1">{item.description}</p>
                    <span className="text-[10px] text-muted-foreground">{item.schedule_label} · {item.location}</span>
                  </div>
                  <Badge variant="outline" className="text-[9px] capitalize shrink-0">
                    {item.kind === "halal_event" ? "Event" : "Welfare"}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-w-md">
          {active && (
            <>
              <DialogHeader>
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-2">
                  <active.icon className="h-6 w-6 text-primary" />
                </div>
                <DialogTitle className="font-display">{active.title}</DialogTitle>
                <DialogDescription className="font-body text-xs">{active.details}</DialogDescription>
              </DialogHeader>

              {active.linkTo ? (
                <div className="space-y-2 mt-2">
                  <Button asChild className="w-full justify-between font-body text-xs">
                    <Link to={active.linkTo} onClick={() => setActive(null)}>
                      {active.actions[0]} <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmitRequest} className="space-y-3 mt-2">
                  <div>
                    <Label className="text-xs">Subject</Label>
                    <Input
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={active.slug === "lost-found" ? "e.g. Found notebook near Masjid" : "Brief summary"}
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Location (optional)</Label>
                    <Input
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Block 513 or Main Masjid"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Details</Label>
                    <Textarea
                      required
                      rows={3}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="Provide details for the assigned sector or committee team..."
                    />
                  </div>
                  <Button type="submit" disabled={submitting} className="w-full text-xs">
                    {submitting ? "Submitting..." : active.actions[0] || "Submit"}
                  </Button>
                </form>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
};

export default Services;

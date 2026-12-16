import { Link, useParams } from "react-router-dom";
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, Send, Leaf } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { NaturePageHeader } from "@/components/layout/NaturePageHeader";
import { SEO } from "@/components/SEO";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { serviceRequestError, universityServices } from "@/lib/universityServices";
import NotFound from "./NotFound";
import { toast } from "sonner";

export default function ServiceDetail() {
  const { serviceSlug } = useParams();
  const service = universityServices.find(s => s.slug === serviceSlug);
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [location, setLocation] = useState("");
  useEffect(() => { setSubject(""); setDetails(""); setLocation(""); }, [serviceSlug]);
  const key = ["service-requests", user?.id, profile?.university_id, serviceSlug];
  const requests = useQuery({
    queryKey: key,
    enabled: Boolean(service && user && profile?.university_id),
    queryFn: async () => {
      const { data, error } = await supabase.from("service_requests").select("id,subject,details,status,staff_note,created_at")
        .eq("user_id", user!.id).eq("university_id", profile!.university_id).eq("service", serviceSlug!).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const submit = useMutation({
    mutationFn: async () => {
      if (!service || !user || !profile?.university_id) throw new Error("Complete your student profile before sending a request.");
      const validation = serviceRequestError(subject, details);
      if (validation) throw new Error(validation);
      const { error } = await supabase.from("service_requests").insert({
        user_id: user.id, university_id: profile.university_id, service: service.slug,
        kind: ["safety", "grievance"].includes(service.slug) ? "grievance" : "service",
        subject: subject.trim(), details: details.trim(), location: location.trim() || null, status: "open",
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setSubject(""); setDetails(""); setLocation("");
      await queryClient.invalidateQueries({ queryKey: ["service-requests"] });
      toast.success("Your request has been sent. Track its response below.");
    },
  });
  if (!service) return <NotFound />;
  const linked = "link" in service ? service : null;
  const onSubmit = (event: FormEvent) => { event.preventDefault(); submit.mutate(); };
  return <AppLayout>
    <SEO title={`${service.title} — ASTU Muslim Jemea`} description={service.desc} path={`/services/${service.slug}`} />
    <div className="mx-auto max-w-5xl p-4 md:p-6 space-y-6">
      <Button asChild variant="ghost"><Link to="/services"><ArrowLeft className="mr-2 h-4 w-4" />All university services</Link></Button>
      <NaturePageHeader title={service.title} subtitle={service.desc} />
      <div className="grid gap-6 lg:grid-cols-2 items-start">
        <div className="space-y-6">
          <Card><CardContent className="p-6 space-y-4">
            <Leaf className="h-8 w-8 text-primary" />
            <h2 className="font-display text-xl font-bold">How we can help</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{service.details}</p>
            <Badge variant="outline">Your university community</Badge>
            {linked && <Button asChild className="w-full h-auto min-h-11 whitespace-normal"><Link to={linked.link}>{linked.linkLabel}<ArrowUpRight className="ml-2 h-4 w-4 shrink-0" /></Link></Button>}
          </CardContent></Card>
          <Card><CardHeader><CardTitle className="text-lg">Your requests</CardTitle></CardHeader><CardContent className="space-y-4">
            {!profile && <p className="text-sm text-muted-foreground">Complete your profile to view your requests.</p>}
            {requests.isLoading && <p role="status">Loading your requests…</p>}
            {requests.isError && <div role="alert"><p>Could not load your requests.</p><Button variant="outline" onClick={() => void requests.refetch()}>Retry</Button></div>}
            {profile && requests.isSuccess && !requests.data.length && <p className="text-sm text-muted-foreground">No requests yet. Your submissions and staff responses will appear here.</p>}
            {requests.data?.map(r => <article key={r.id} className="rounded-xl border border-border bg-secondary/40 p-4 space-y-2">
              <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold break-words">{r.subject}</h3><Badge variant="secondary" className="capitalize">{r.status.replace(/_/g, " ")}</Badge></div>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap break-words">{r.details}</p>
              <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</p>
              {r.staff_note && <p className="text-sm border-t border-border pt-2 whitespace-pre-wrap break-words"><strong>Staff response: </strong>{r.staff_note}</p>}
            </article>)}
          </CardContent></Card>
        </div>
        <Card><CardHeader><CardTitle className="text-lg">{service.action}</CardTitle><p className="text-sm text-muted-foreground">Visible to you and authorised staff at your university. Requests are not emergency messages.</p></CardHeader>
          <CardContent><form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2"><Label htmlFor="service-subject">Subject</Label><Input id="service-subject" required minLength={3} maxLength={140} value={subject} onChange={e => setSubject(e.target.value)} placeholder={`Briefly describe your ${service.title.toLowerCase()} request`} /></div>
            <div className="space-y-2"><Label htmlFor="service-location">Location (optional)</Label><Input id="service-location" maxLength={200} value={location} onChange={e => setLocation(e.target.value)} placeholder="e.g. Main library or your dormitory block" /></div>
            <div className="space-y-2"><Label htmlFor="service-details">Details</Label><Textarea id="service-details" required minLength={5} maxLength={2000} rows={5} value={details} onChange={e => setDetails(e.target.value)} placeholder="Explain what you need, relevant dates and how the team can help." /></div>
            {submit.isError && <p role="alert" className="text-sm text-destructive break-words">{submit.error.message}</p>}
            <Button type="submit" disabled={submit.isPending || !profile} className="w-full min-h-11"><Send className="mr-2 h-4 w-4" />{submit.isPending ? "Sending…" : "Send request"}</Button>
            {!profile && <Button asChild variant="outline" className="w-full"><Link to="/profile">Complete your profile</Link></Button>}
          </form></CardContent>
        </Card>
      </div>
    </div>
  </AppLayout>;
}
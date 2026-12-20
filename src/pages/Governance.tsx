import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { NaturePageHeader } from "@/components/layout/NaturePageHeader";
import { SEO } from "@/components/SEO";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { addElectionCandidate, castVerifiedVote, fetchElectionsWithCandidates, updateElectionPhase, PORTAL_DATA_SYNC_EVENT } from "@/lib/portalDataStore";
import { electionAccess } from "@/lib/electionAccess";
import { ASTU_DEPARTMENTS } from "@/lib/astuDepartments";
import { localDateKey } from "@/lib/communityManagement";
import { toast } from "sonner";

export default function Governance() {
  const { user, profile, roles } = useAuth();
  const queryClient = useQueryClient();
  const isStaff = roles.some(r => ["admin", "committee"].includes(r));
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [reason, setReason] = useState("");
  const [electionId, setElectionId] = useState("");
  const key = ["elections", profile?.university_id, profile?.gender, user?.id];
  const elections = useQuery({ queryKey: key, enabled: Boolean(profile), queryFn: () => fetchElectionsWithCandidates(profile?.university_id) });
  const ballots = useQuery({ queryKey: ["my-ballots", user?.id], enabled: Boolean(user), queryFn: async () => {
    const { data, error } = await supabase.from("election_votes").select("election_id").eq("voter_id", user!.id);
    if (error) throw error;
    return (data ?? []).map(b => b.election_id);
  } });
  const refresh = async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ["elections"] }), queryClient.invalidateQueries({ queryKey: ["my-ballots"] })]); };
  useEffect(() => {
    const onSync = () => { void queryClient.invalidateQueries({ queryKey: ["elections"] }); };
    window.addEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
    if (!profile?.university_id) return () => window.removeEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
    const channel = supabase.channel(`elections-${user?.id}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "elections", filter: `university_id=eq.${profile.university_id}` }, onSync)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "elections", filter: `university_id=eq.${profile.university_id}` }, onSync).subscribe();
    return () => { window.removeEventListener(PORTAL_DATA_SYNC_EVENT, onSync); void supabase.removeChannel(channel); };
  }, [queryClient, profile?.university_id, user?.id]);
  const nominate = useMutation({ mutationFn: () => addElectionCandidate({ electionId, fullName: name.trim(), department, manifesto: reason.trim() }), onSuccess: async () => { setName(""); setReason(""); toast.success("Nomination submitted for committee review."); await refresh(); } });
  const vote = useMutation({ mutationFn: async (params: { electionId: string; candidateId: string }) => {
    const result = await castVerifiedVote(params);
    if (!result.ok) throw new Error(result.error);
  }, onSuccess: async () => { toast.success("Your anonymous ballot was recorded."); await refresh(); } });
  const shortlist = useMutation({ mutationFn: async (candidateId: string) => {
    const { error } = await supabase.from("election_candidates").update({ verified_identity: true, is_shortlisted: true }).eq("id", candidateId).select("id").single();
    if (error) throw error;
  }, onSuccess: refresh });
  const openVoting = useMutation({ mutationFn: (id: string) => updateElectionPhase(id, "voting_open"), onSuccess: refresh });
  const today = localDateKey();
  const division = profile?.gender === "female" ? "sisters" : "brothers";
  const visibleElections = (elections.data ?? []).filter(e => isStaff || e.division === division);
  const nominationElections = visibleElections.filter(e => electionAccess(e, today).nominationOpen);
  const error = nominate.error || vote.error || shortlist.error || openVoting.error;
  const submitNomination = (event: FormEvent) => { event.preventDefault(); nominate.mutate(); };
  return <AppLayout>
    <SEO title="Governance & Elections — ASTU Muslim Jemea" description="Annual nominations, committee shortlisting and verified student ballots." path="/governance" />
    <div className="mx-auto max-w-4xl p-4 md:p-6 space-y-6">
      <NaturePageHeader title="Governance & Elections" subtitle="Annual nominations, fair shortlisting and student ballots" />
      <Card><CardContent className="p-6"><p className="text-sm text-muted-foreground leading-relaxed">Elections stay closed outside their annual schedule. Students nominate candidates; the Committee confirms identities and selects two nominees per sector. Verified students then cast one anonymous ballot on the scheduled voting date.</p></CardContent></Card>
      {elections.isLoading && <p role="status">Loading your university elections…</p>}
      {(elections.isError || ballots.isError) && <div role="alert"><p>Could not load elections or your ballot status.</p><Button variant="outline" onClick={() => void refresh()}>Retry</Button></div>}
      {error && <p role="alert" className="text-sm text-destructive break-words">{error.message}</p>}
      {elections.isSuccess && visibleElections.length === 0 && <Card><CardContent className="p-8 text-center space-y-2"><h2 className="font-display text-xl font-bold">Elections are closed</h2><p className="text-sm text-muted-foreground">Your Committee has not published an election schedule for your university and division.</p></CardContent></Card>}
      {nominationElections.length > 0 && <Card><CardHeader><CardTitle>Nominate a candidate</CardTitle></CardHeader><CardContent><form onSubmit={submitNomination} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="nomination-election">Sector election</Label><select id="nomination-election" value={electionId} required onChange={e => setElectionId(e.target.value)} className="w-full min-h-11 rounded-md border border-input bg-background px-3"><option value="">Choose an open election</option>{nominationElections.map(e => <option key={e.id} value={e.id}>{e.title} · {e.division}</option>)}</select></div>
        <div className="space-y-2"><Label htmlFor="nomination-name">Candidate full name</Label><Input id="nomination-name" required minLength={3} maxLength={120} value={name} onChange={e => setName(e.target.value)} placeholder="Enter the student's official full name" /></div>
        <div className="space-y-2"><Label htmlFor="nomination-department">Department</Label><select id="nomination-department" required value={department} onChange={e => setDepartment(e.target.value)} className="w-full min-h-11 rounded-md border border-input bg-background px-3"><option value="">Choose the candidate's department</option>{ASTU_DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}</select></div>
        <div className="space-y-2"><Label htmlFor="nomination-reason">Why this candidate?</Label><Textarea id="nomination-reason" required minLength={5} maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} placeholder="Describe their service, experience and qualifications." /></div>
        <Button type="submit" disabled={nominate.isPending} className="w-full min-h-11">{nominate.isPending ? "Submitting…" : "Submit nomination"}</Button>
      </form></CardContent></Card>}
      {visibleElections.map(e => {
        const access = electionAccess(e, today);
        const selected = e.candidates.filter(c => c.is_shortlisted && c.verified_identity);
        const voted = ballots.data?.includes(e.id);
        return <Card key={e.id}><CardHeader><div className="flex flex-wrap justify-between gap-3"><CardTitle className="text-xl">{e.title}</CardTitle><Badge variant="outline" className="capitalize">{e.division}</Badge></div><p className="text-sm text-muted-foreground">Voting date: {e.voting_date} · {access.votingOpen ? "Voting open" : access.nominationOpen ? "Nominations open" : access.resultsPublished ? "Results published" : "Voting closed"}</p></CardHeader><CardContent className="space-y-4">
          {voted && <p className="text-sm font-semibold text-primary">Your ballot has been cast.</p>}
          {!e.candidates.length && <p className="text-sm text-muted-foreground">No nominations submitted yet.</p>}
          {(isStaff ? e.candidates : e.candidates.filter(c => c.is_shortlisted)).map(c => <article key={c.id} className="rounded-xl border border-border bg-secondary/40 p-4 space-y-3">
            <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{c.full_name}</h3><Badge variant="secondary">{c.is_shortlisted ? "Shortlisted" : "Pending review"}</Badge></div>
            <p className="text-xs text-muted-foreground">{c.department}</p><p className="text-sm whitespace-pre-wrap break-words">{c.manifesto}</p>
            {access.resultsPublished && <p className="text-sm font-semibold">{c.vote_count} votes</p>}
            {access.votingOpen && c.is_shortlisted && <Button className="w-full min-h-11" disabled={vote.isPending || Boolean(voted) || !ballots.isSuccess || !profile?.is_verified} onClick={() => vote.mutate({ electionId: e.id, candidateId: c.id })}>Cast anonymous vote for {c.full_name}</Button>}
            {isStaff && !c.is_shortlisted && !access.resultsPublished && <Button variant="outline" className="min-h-11" disabled={shortlist.isPending || selected.length >= 2} onClick={() => shortlist.mutate(c.id)}>Confirm identity & shortlist</Button>}
          </article>)}
          {access.votingOpen && !profile?.is_verified && <p className="text-sm text-muted-foreground">Complete student verification before voting.</p>}
          {isStaff && e.phase !== "voting_open" && !access.resultsPublished && <Button className="min-h-11" disabled={openVoting.isPending || selected.length !== 2} onClick={() => openVoting.mutate(e.id)}>Open voting for the scheduled date</Button>}
        </CardContent></Card>;
      })}
    </div>
  </AppLayout>;
}

import { NaturePageHeader } from "@/components/layout/NaturePageHeader";
import { AppLayout } from "@/components/layout/AppLayout";
import { SEO } from "@/components/SEO";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Vote, FileText, CheckCircle, BarChart3, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  addElectionCandidate,
  castVerifiedVote,
  fetchElectionsWithCandidates,
  PORTAL_DATA_SYNC_EVENT,
  type IntegratedElection,
} from "@/lib/portalDataStore";
import { tallySectorElection } from "@/lib/portalWorkflows";

type TabPhase = "nomination" | "shortlisting" | "voting" | "closed";

const Governance = () => {
  const { user, profile } = useAuth();
  const [elections, setElections] = useState<IntegratedElection[]>([]);
  const [nomineeName, setNomineeName] = useState("");
  const [nomineeDept, setNomineeDept] = useState("");
  const [nomineeElectionId, setNomineeElectionId] = useState("");
  const [reason, setReason] = useState("");
  const [phase, setPhase] = useState<TabPhase>("voting");
  const [myVotes, setMyVotes] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(`astu:votes:${user?.id || "anon"}`);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  const loadElections = useCallback(async () => {
    const rows = await fetchElectionsWithCandidates(profile?.university_id);
    setElections(rows);
  }, [profile?.university_id]);

  useEffect(() => {
    void loadElections();
    const onSync = (e: Event) => {
      const scope = (e as CustomEvent<{ scope?: string }>).detail?.scope;
      if (!scope || scope === "elections") void loadElections();
    };
    window.addEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
    return () => window.removeEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
  }, [loadElections]);

  const userDivision = profile?.gender === "female" ? "sisters" : profile?.gender === "male" ? "brothers" : null;
  const scopedElections = userDivision
    ? elections.filter((e) => e.division === userDivision)
    : elections;

  useEffect(() => {
    if (scopedElections.length > 0 && !scopedElections.some((e) => e.id === nomineeElectionId)) {
      setNomineeElectionId(scopedElections[0].id);
    }
  }, [scopedElections, nomineeElectionId]);

  const nominationElections = scopedElections.filter((e) => e.phase === "nominations_open");
  const shortlistElections = scopedElections.filter((e) => e.candidates.some((c) => c.is_shortlisted));
  const votingElections = scopedElections.filter((e) => e.phase === "voting_open");
  const publishedElections = scopedElections.filter((e) => e.phase === "results_published" || e.phase === "voting_open");

  const submitNomination = async () => {
    if (!nomineeName.trim() || !reason.trim() || !nomineeElectionId) {
      return toast.error("Please fill all nomination fields");
    }
    await addElectionCandidate({
      electionId: nomineeElectionId,
      fullName: nomineeName.trim(),
      department: nomineeDept.trim() || profile?.department || "ASTU Student",
      manifesto: reason.trim(),
    });
    toast.success(`Nomination submitted for ${nomineeName.trim()}`);
    setNomineeName("");
    setNomineeDept("");
    setReason("");
    void loadElections();
  };

  const handleCastVote = async (electionId: string, candidateId: string, candidateName: string) => {
    if (myVotes[electionId]) return toast.error("You already voted in this sector");
    const result = await castVerifiedVote({ electionId, candidateId, userId: user?.id });
    if (!result.ok) {
      return toast.error(result.error || "Could not record vote");
    }
    const nextVotes = { ...myVotes, [electionId]: candidateId };
    setMyVotes(nextVotes);
    try {
      localStorage.setItem(`astu:votes:${user?.id || "anon"}`, JSON.stringify(nextVotes));
    } catch {
      // Ignore storage errors
    }
    toast.success(`Anonymous verified vote cast for ${candidateName}`);
    void loadElections();
  };

  return (
    <AppLayout>
      <SEO title="Governance & Elections — ASTU Muslim Jemea" description="Leadership, sector Amirs, and seasonal election workflow for the ASTU Muslim community." path="/governance" />
      <div className="w-full max-w-3xl mx-auto p-3 md:p-5 space-y-4">
        <NaturePageHeader title="Governance & Elections" subtitle="Verified anonymous sector elections & committee oversight">
          <div className="flex items-center justify-center gap-2">
            <Badge variant="outline" className="text-primary border-primary/30 capitalize">
              {userDivision ? `${userDivision} Ballots` : "All Ballots"}
            </Badge>
            <Badge variant="secondary" className="text-xs">
              {votingElections.length} Open Now
            </Badge>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-4">
            {(["nomination", "shortlisting", "voting"] as TabPhase[]).map((p) => (
              <Button
                variant="outline"
                key={p}
                onClick={() => setPhase(p)}
                className={`block h-auto rounded-lg p-3 border text-center transition ${phase === p ? "bg-primary/15 border-primary" : "bg-card/60 border-border/50"}`}
              >
                {p === "nomination" && <FileText className="h-4 w-4 mx-auto text-primary mb-1" />}
                {p === "shortlisting" && <Sparkles className="h-4 w-4 mx-auto text-gold mb-1" />}
                {p === "voting" && <Vote className="h-4 w-4 mx-auto text-accent mb-1" />}
                <p className="font-display text-xs font-bold capitalize">{p}</p>
              </Button>
            ))}
          </div>
        </NaturePageHeader>

        <Tabs value={phase} onValueChange={(v) => setPhase(v as TabPhase)}>
          <TabsList className="w-full grid grid-cols-4 h-auto">
            <TabsTrigger value="nomination" className="text-[11px] py-2">Nominate</TabsTrigger>
            <TabsTrigger value="shortlisting" className="text-[11px] py-2">Shortlist</TabsTrigger>
            <TabsTrigger value="voting" className="text-[11px] py-2">Vote ({votingElections.length})</TabsTrigger>
            <TabsTrigger value="closed" className="text-[11px] py-2">Results</TabsTrigger>
          </TabsList>

          <TabsContent value="nomination" className="mt-3 space-y-3">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" /> Nominate a Candidate
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs">Sector Election</Label>
                  <select
                    value={nomineeElectionId}
                    onChange={(e) => setNomineeElectionId(e.target.value)}
                    className="mt-1 w-full h-9 px-3 rounded-md border border-input bg-background text-sm"
                  >
                    {(nominationElections.length > 0 ? nominationElections : scopedElections).map((el) => (
                      <option key={el.id} value={el.id}>{el.title} ({el.division})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="text-xs">Candidate Full Name</Label>
                  <Input value={nomineeName} onChange={(e) => setNomineeName(e.target.value)} placeholder="Br. Ahmed M." className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs">Department</Label>
                  <Input value={nomineeDept} onChange={(e) => setNomineeDept(e.target.value)} placeholder="e.g. Electrical Engineering" className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs">Why this candidate?</Label>
                  <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Briefly explain qualifications & service record..." className="mt-1" rows={3} />
                </div>
                <Button onClick={() => void submitNomination()} className="w-full">Submit Nomination</Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="shortlisting" className="mt-3 space-y-3">
            <p className="font-body text-xs text-muted-foreground">Verified candidates shortlisted by the Election Committee:</p>
            {shortlistElections.map((el) => (
              <Card key={el.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-display">{el.title}</CardTitle>
                    <Badge variant="outline" className="text-[10px] capitalize">{el.division}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {el.candidates.filter((c) => c.is_shortlisted).map((c) => (
                    <div key={c.id} className="p-2.5 rounded-lg bg-secondary">
                      <div className="flex items-center justify-between">
                        <p className="font-body text-sm font-semibold">{c.full_name}</p>
                        <Badge variant="outline" className="text-[9px]">{c.verified_identity ? "Verified ID" : "Pending"}</Badge>
                      </div>
                      <p className="font-body text-[11px] text-muted-foreground mt-0.5">{c.department} — {c.manifesto}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="voting" className="mt-3 space-y-3">
            {votingElections.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-xs text-muted-foreground">
                  No sector ballots are currently open for voting. Check the Shortlist or Results tab.
                </CardContent>
              </Card>
            ) : (
              votingElections.map((el) => {
                const tally = tallySectorElection(
                  el.candidates.map((c) => ({
                    id: c.id,
                    name: c.full_name,
                    department: c.department,
                    votes: c.vote_count,
                    verifiedIdentity: c.verified_identity,
                  }))
                );
                const votedCandidateId = myVotes[el.id];
                return (
                  <Card key={el.id}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-display flex items-center justify-between">
                        <span>{el.title}</span>
                        {votedCandidateId && <Badge className="text-[9px] bg-primary/20 text-primary">Voted ✓</Badge>}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {el.candidates.map((c) => {
                        const row = tally.rows.find((r) => r.id === c.id);
                        const pct = row?.sharePercent ?? 0;
                        return (
                          <div key={c.id} className="space-y-1">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-body text-sm font-medium">{c.full_name}</p>
                                <p className="font-body text-[11px] text-muted-foreground">{c.department}</p>
                              </div>
                              <span className="font-body text-xs text-primary font-bold">{pct}%</span>
                            </div>
                            <Progress value={pct} className="h-1.5" />
                            <Button
                              size="sm"
                              variant={votedCandidateId === c.id ? "default" : "outline"}
                              disabled={!!votedCandidateId}
                              onClick={() => void handleCastVote(el.id, c.id, c.full_name)}
                              className="w-full h-8 text-xs"
                            >
                              {votedCandidateId === c.id ? "Your Verified Vote" : votedCandidateId ? "Ballot Cast" : "Cast Anonymous Vote"}
                            </Button>
                          </div>
                        );
                      })}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </TabsContent>

          <TabsContent value="closed" className="mt-3 space-y-3">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" /> Committee-Published Results
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {publishedElections.map((el) => {
                  const tally = tallySectorElection(
                    el.candidates.map((c) => ({
                      id: c.id,
                      name: c.full_name,
                      department: c.department,
                      votes: c.vote_count,
                      verifiedIdentity: c.verified_identity,
                    }))
                  );
                  const winnerVotes = tally.rows[0]?.votes ?? 0;
                  return (
                    <div key={el.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary">
                      <div className="min-w-0">
                        <p className="font-body text-sm font-medium truncate">{el.title}</p>
                        <p className="font-body text-xs text-muted-foreground flex items-center gap-1">
                          <CheckCircle className="h-3 w-3 text-primary" /> {tally.leaderName || "Awaiting tally"}
                        </p>
                      </div>
                      <span className="font-body text-xs text-muted-foreground shrink-0">
                        {winnerVotes}/{tally.totalVotes} votes
                      </span>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default Governance;

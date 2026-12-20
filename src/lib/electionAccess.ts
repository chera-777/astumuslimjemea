export function electionAccess(election: { phase: string; voting_date: string }, today: string) {
  const votingDate = new Date(election.voting_date + "T00:00:00Z");
  const nominationStart = new Date(votingDate);
  nominationStart.setUTCDate(nominationStart.getUTCDate() - 14);
  return {
    nominationOpen: election.phase === "nominations_open" && today >= nominationStart.toISOString().slice(0, 10) && today < election.voting_date,
    votingOpen: election.phase === "voting_open" && today === election.voting_date,
    resultsPublished: election.phase === "results_published",
  };
}

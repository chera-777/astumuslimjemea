import { useCallback, useEffect, useState } from "react";
import { NaturePageHeader } from "@/components/layout/NaturePageHeader";
import { AppLayout } from "@/components/layout/AppLayout";
import { SEO } from "@/components/SEO";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { motion } from "framer-motion";
import { Flame, Star, Zap, BookOpen, Heart, Users, Check } from "lucide-react";
import { Leaderboard } from "@/components/Leaderboard";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchIslamicResources,
  PORTAL_DATA_SYNC_EVENT,
  type IslamicResourceItem,
} from "@/lib/portalDataStore";
import { toast } from "sonner";
import eventChallenge from "@/assets/event-challenge.jpg";
import eventTafsir from "@/assets/event-tafsir.jpg";
import eventHadith from "@/assets/event-hadith.jpg";

const challengeCovers = [eventChallenge, eventTafsir, eventHadith];

const leaderboard = [
  { rank: 1, name: "Br. Yusuf K.", xp: 4520, badge: "🥇" },
  { rank: 2, name: "Sr. Fatima A.", xp: 4280, badge: "🥈" },
  { rank: 3, name: "Br. Ibrahim S.", xp: 3990, badge: "🥉" },
  { rank: 4, name: "Br. Hassan B.", xp: 3650, badge: "" },
  { rank: 5, name: "Sr. Aisha M.", xp: 3420, badge: "" },
  { rank: 12, name: "You", xp: 2180, badge: "", you: true },
];

const myBadges = [
  { name: "First Step", icon: "🌱", earned: true },
  { name: "Week Warrior", icon: "🔥", earned: true },
  { name: "Quran Reader", icon: "📖", earned: true },
  { name: "Dhikr Master", icon: "📿", earned: false },
  { name: "Mentor", icon: "🎓", earned: false },
  { name: "Champion", icon: "👑", earned: false },
];

const Challenges = () => {
  const { profile } = useAuth();
  const [challenges, setChallenges] = useState<IslamicResourceItem[]>([]);
  const [joinedIds, setJoinedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("astu:joined_challenges");
      return raw ? (JSON.parse(raw) as string[]) : ["ir-1"];
    } catch {
      return ["ir-1"];
    }
  });

  const loadChallenges = useCallback(async () => {
    const rows = await fetchIslamicResources(profile?.university_id);
    setChallenges(rows.filter((r) => r.kind === "challenge"));
  }, [profile?.university_id]);

  useEffect(() => {
    void loadChallenges();
    const onSync = (e: Event) => {
      const scope = (e as CustomEvent<{ scope?: string }>).detail?.scope;
      if (!scope || scope === "qiraat") void loadChallenges();
    };
    window.addEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
    return () => window.removeEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
  }, [loadChallenges]);

  const toggleJoin = (item: IslamicResourceItem) => {
    const exists = joinedIds.includes(item.id);
    const next = exists ? joinedIds.filter((id) => id !== item.id) : [...joinedIds, item.id];
    setJoinedIds(next);
    try {
      localStorage.setItem("astu:joined_challenges", JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    toast.success(exists ? `Paused ${item.title}` : `Joined ${item.title} (+${item.xp_reward} XP available)`);
  };

  return (
    <AppLayout>
      <SEO title="Spiritual Challenges & Leaderboard" description="Join active spiritual and learning challenges and climb the leaderboard." path="/challenges" />
      <div className="w-full max-w-5xl mx-auto p-3 md:p-5 space-y-4 overflow-x-hidden">
        <NaturePageHeader title="Islamic Challenges" subtitle="Learning, remembrance, and community achievements">
          <div className="grid grid-cols-3 gap-2 mt-4">
            {[
              { icon: Zap, label: "Total XP", value: "2,180", color: "text-gold" },
              { icon: Flame, label: "Day Streak", value: "21", color: "text-accent" },
              { icon: Star, label: "Badges", value: "3", color: "text-primary" },
            ].map((s) => (
              <motion.div
                key={s.label}
                whileHover={{ y: -2, scale: 1.03 }}
                className="p-3 text-center"
              >
                <s.icon className={`h-5 w-5 mx-auto ${s.color}`} />
                <p className={`font-display text-lg font-bold ${s.color} mt-1`}>{s.value}</p>
                <p className="font-body text-xs text-muted-foreground">{s.label}</p>
              </motion.div>
            ))}
          </div>
          <div className="mt-3 text-left border-t border-border/40 pt-4">
            <div className="flex items-center justify-between mb-1">
              <span className="font-body text-[10px] text-muted-foreground">Next badge: <strong className="text-foreground">Dhikr Master</strong></span>
              <span className="font-display text-[10px] font-bold text-primary">68%</span>
            </div>
            <Progress value={68} className="h-1.5" />
          </div>
        </NaturePageHeader>

        <Tabs defaultValue="active" className="w-full">
          <TabsList className="w-full flex overflow-x-auto scrollbar-hide h-auto bg-secondary/50 justify-start">
            <TabsTrigger value="active" className="font-body text-xs py-2 px-3 shrink-0">🔥 Active ({challenges.length})</TabsTrigger>
            <TabsTrigger value="leaderboard" className="font-body text-xs py-2 px-3 shrink-0">🏆 Leaderboard</TabsTrigger>
            <TabsTrigger value="badges" className="font-body text-xs py-2 px-3 shrink-0">🎖️ Badges</TabsTrigger>
          </TabsList>

          <TabsContent value="active" className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-5">
            {challenges.map((c, idx) => {
              const joined = joinedIds.includes(c.id);
              const baseJoined = 84 + idx * 38 + (joined ? 1 : 0);
              const pct = joined ? Math.min(85, 45 + idx * 15) : 20;
              const cover = challengeCovers[idx % challengeCovers.length];
              const CategoryIcon = c.category.toLowerCase().includes("zikr") ? Heart : BookOpen;
              return (
                <Card key={c.id} className="overflow-hidden border-border/60 hover:shadow-glow transition-all group">
                  <div className="relative aspect-[16/9] overflow-hidden">
                    <img src={cover} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute top-2 left-2">
                      <Badge className="bg-card/95 text-primary border-border text-xs"><Zap className="h-3 w-3 mr-1" />{c.xp_reward} XP</Badge>
                    </div>
                    <div className="absolute top-2 right-2">
                      <Badge variant="outline" className="text-xs bg-card/95">{c.duration_or_pages || c.schedule_label}</Badge>
                    </div>
                  </div>
                  <CardContent className="p-5">
                    <div className="flex items-center gap-1.5 text-xs text-primary mb-1">
                      <CategoryIcon className="h-3.5 w-3.5" />
                      <span>{c.category}</span>
                    </div>
                    <h2 className="font-display text-xl font-bold leading-tight">{c.title}</h2>
                    <p className="font-body text-sm text-muted-foreground mt-2 mb-5">{c.description}</p>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-body text-xs text-muted-foreground"><Users className="h-3 w-3 inline mr-1" />{baseJoined} joined</span>
                      <span className="font-display text-xs font-bold text-primary">{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-1.5 mb-2" />
                    <Button
                      variant={joined ? "outline" : "nature"}
                      className="w-full h-11 text-sm mt-4"
                      onClick={() => toggleJoin(c)}
                    >
                      {joined ? <><Check className="h-4 w-4 mr-1.5" /> Continue Challenge</> : "Join Challenge"}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          <TabsContent value="leaderboard" className="mt-3 space-y-2">
            {isSupabaseConfigured ? (
              <Leaderboard />
            ) : (
              leaderboard.map((u) => (
                <Card key={u.rank} className={u.you ? "border-primary/50 bg-primary/5" : ""}>
                  <CardContent className="p-3 flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold ${u.rank <= 3 ? "gradient-gold text-primary-foreground" : "bg-secondary"}`}>
                      {u.badge || `#${u.rank}`}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display text-sm font-bold truncate">{u.name}</p>
                      <p className="font-body text-[10px] text-muted-foreground">Rank #{u.rank}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-base font-bold text-gold">{u.xp.toLocaleString()}</p>
                      <p className="font-body text-[9px] text-muted-foreground">XP</p>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="badges" className="mt-3 grid grid-cols-3 gap-2.5">
            {myBadges.map((b) => (
              <Card key={b.name} className={b.earned ? "border-gold/40 bg-gold/5" : "opacity-50"}>
                <CardContent className="p-3 text-center">
                  <div className="text-3xl">{b.icon}</div>
                  <p className="font-display text-xs font-bold mt-1">{b.name}</p>
                  <p className="font-body text-[9px] text-muted-foreground">{b.earned ? "Earned" : "Locked"}</p>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default Challenges;

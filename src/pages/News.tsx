import { AppLayout } from "@/components/layout/AppLayout";
import { SEO } from "@/components/SEO";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Newspaper, Calendar, Star, MapPin, Clock, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { fetchPortalNews, PORTAL_DATA_SYNC_EVENT, type PortalNewsItem } from "@/lib/portalDataStore";
import eventTafsir from "@/assets/event-tafsir.jpg";
import eventHadith from "@/assets/event-hadith.jpg";
import eventFiqh from "@/assets/event-fiqh.jpg";
import eventChallenge from "@/assets/event-challenge.jpg";
import eventMath from "@/assets/event-math.jpg";
import eventCoding from "@/assets/event-coding.jpg";
import { NaturePageHeader } from "@/components/layout/NaturePageHeader";

const categoryImages: Record<string, string> = {
  Ramadan: eventTafsir,
  Academic: eventMath,
  "Qira'at": eventChallenge,
  Social: eventFiqh,
  Financial: eventCoding,
  Governance: eventHadith,
};

const categoryColors: Record<string, string> = {
  Ramadan: "bg-teal/15 text-teal border-teal/30",
  Academic: "bg-blue/15 text-blue border-blue/30",
  "Qira'at": "bg-primary/15 text-primary border-primary/30",
  Social: "bg-accent/15 text-accent border-accent/30",
  Financial: "bg-primary/15 text-primary border-primary/30",
  Governance: "bg-accent/15 text-accent border-accent/30",
  General: "bg-primary/15 text-primary border-primary/30",
};

const eventCategories = new Set(["Ramadan", "Qira'at", "Social"]);

const News = () => {
  const { profile } = useAuth();
  const [tab, setTab] = useState<"all" | "news" | "events">("all");
  const [items, setItems] = useState<PortalNewsItem[]>([]);

  const loadNews = useCallback(async () => {
    const rows = await fetchPortalNews(profile?.university_id);
    setItems(rows);
  }, [profile?.university_id]);

  useEffect(() => {
    void loadNews();
  }, [loadNews]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#events") {
      setTab("events");
    }
    const onSync = (event: Event) => {
      const scope = (event as CustomEvent<{ scope?: string }>).detail?.scope;
      if (!scope || scope === "news") void loadNews();
    };
    window.addEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
    return () => window.removeEventListener(PORTAL_DATA_SYNC_EVENT, onSync);
  }, [loadNews]);

  const mapped = items.map((item) => {
    const words = item.summary.trim().split(/\s+/).filter(Boolean).length;
    const readMin = Math.max(2, Math.ceil(words / 45));
    return {
      ...item,
      date: new Date(item.created_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      readTime: `${readMin} min read`,
      featured: item.is_featured,
      image: categoryImages[item.category] || eventTafsir,
      location: item.location || "ASTU Campus",
    };
  });

  const filtered = mapped.filter((n) =>
    tab === "all" ? true : tab === "events" ? eventCategories.has(n.category) : !eventCategories.has(n.category)
  );
  const featured = filtered.find((n) => n.featured) || filtered[0];
  const rest = filtered.filter((n) => n !== featured);

  return (
    <AppLayout>
      <SEO
        title="News & Events — ASTU Muslim Jemea"
        description="Latest news, announcements, and upcoming community events from ASTU Muslim Jemea."
        path="/news"
        jsonLd={mapped.map((n) => ({
          "@context": "https://schema.org",
          "@type": "NewsArticle",
          headline: n.title,
          description: n.summary,
          datePublished: n.created_at,
          articleSection: n.category,
        }))}
      />
      <div className="space-y-6">
        <NaturePageHeader title="News & Events" subtitle="University updates and community gatherings" />

        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="grid grid-cols-3 w-full max-w-md mx-auto">
            <TabsTrigger value="all" className="text-sm font-body">All</TabsTrigger>
            <TabsTrigger value="news" className="text-sm font-body">News</TabsTrigger>
            <TabsTrigger value="events" id="events" className="text-sm font-body">Events</TabsTrigger>
          </TabsList>
          <TabsContent value={tab} className="mt-5 space-y-5">
            {featured && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <article className="border-b border-border pb-6 group">
                  <div className="relative aspect-[16/7] min-h-40 overflow-hidden rounded-lg">
                    <img src={featured.image} alt={featured.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                    <Badge className="absolute top-3 left-3 bg-card/95 text-primary border-border text-xs font-body">
                      <Star className="h-3 w-3 mr-1" /> Featured
                    </Badge>
                  </div>
                  <div className="pt-5">
                    <Badge className={`${categoryColors[featured.category] || categoryColors.General} text-xs font-body border mb-3`}>{featured.category}</Badge>
                    <h2 className="font-display text-2xl font-bold text-foreground leading-tight">{featured.title}</h2>
                    <p className="font-body text-sm leading-relaxed text-muted-foreground mt-2 max-w-3xl">{featured.summary}</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-4 text-xs text-muted-foreground font-body">
                      <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {featured.date}</span>
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {featured.readTime}</span>
                      <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {featured.location}</span>
                    </div>
                  </div>
                </article>
              </motion.div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {rest.map((n, i) => (
                <motion.div key={n.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                  <Card className="overflow-hidden border-border/60 hover:border-primary/40 transition-all group h-full">
                    <div className="flex flex-col">
                      <div className="relative aspect-[16/9] overflow-hidden">
                        <img src={n.image} alt={n.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        <Badge className="absolute top-3 left-3 bg-card/95 text-primary text-xs font-body border-border">{n.category}</Badge>
                        {n.featured && (
                          <Badge className="absolute top-3 right-3 bg-card/95 text-primary border-border text-xs font-body">
                            <Star className="h-2.5 w-2.5 mr-0.5" /> Featured
                          </Badge>
                        )}
                      </div>
                      <CardContent className="p-5 flex flex-col gap-3">
                        <h3 className="font-display text-xl font-bold text-foreground leading-tight">{n.title}</h3>
                        <p className="font-body text-sm leading-relaxed text-muted-foreground">{n.summary}</p>
                        <div className="flex items-center justify-between mt-1 pt-2 border-t border-border/50">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground font-body">
                            <span className="flex items-center gap-0.5"><Calendar className="h-3 w-3" /> {n.date}</span>
                            <span className="flex items-center gap-0.5"><MapPin className="h-3 w-3" /> {n.location}</span>
                          </div>
                          <span className="sr-only">{n.readTime}</span>
                        </div>
                      </CardContent>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default News;

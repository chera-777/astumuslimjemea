import { NaturePageHeader } from "@/components/layout/NaturePageHeader";
import { AppLayout } from "@/components/layout/AppLayout";
import { SEO } from "@/components/SEO";
import { Link } from "react-router-dom";
import { Calendar, Package, Brain, DollarSign, Megaphone, BookOpen, Home, Shield, Newspaper, Briefcase, Bus, Stethoscope, BarChart3, Users, ChevronRight } from "lucide-react";
import { universityServices } from "@/lib/universityServices";

const icons = [Calendar, Package, Brain, DollarSign, Megaphone, BookOpen, Home, Shield, Newspaper, Briefcase, Bus, Stethoscope, BarChart3, Users];

export default function Services() {
  return <AppLayout>
    <SEO title="Services — ASTU Muslim Jemea" description="Explore campus services, send requests and track staff responses." path="/services" />
    <div className="mx-auto max-w-6xl p-4 md:p-6 space-y-6">
      <NaturePageHeader title="University Services" subtitle="Campus life, learning, and student support" />
      <p className="text-sm text-muted-foreground text-center">Choose a service to explore its details, take action and track your requests.</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
        {universityServices.map((service, index) => {
          const Icon = icons[index];
          return <Link key={service.slug} to={`/services/${service.slug}`} className="flex min-h-48 flex-col gap-3 rounded-2xl border border-border/60 bg-card p-4 md:p-5 shadow-leaf transition-colors hover:border-primary/40 hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center"><Icon className="h-5 w-5 text-primary" /></div>
            <h2 className="font-display text-lg font-bold leading-tight break-words">{service.title}</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">{service.desc}</p>
            <span className="flex items-center gap-1 mt-auto text-xs font-semibold text-primary">Explore service<ChevronRight className="h-4 w-4" /></span>
          </Link>;
        })}
      </div>
    </div>
  </AppLayout>;
}

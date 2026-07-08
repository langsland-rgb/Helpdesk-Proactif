import React from 'react';
import { 
  ShieldCheck, 
  Clock, 
  Activity, 
  CheckCircle2, 
  AlertTriangle, 
  Cpu 
} from 'lucide-react';
import { DashboardStats as StatsType } from '../types.ts';

interface DashboardStatsProps {
  stats: StatsType | null;
}

export default function DashboardStats({ stats }: DashboardStatsProps) {
  if (!stats) return null;

  const cards = [
    {
      title: "Santé Globale du Parc",
      value: `${stats.healthScore}%`,
      description: "Moyenne de l'état de santé de la flotte",
      icon: ShieldCheck,
      color: stats.healthScore > 85 ? 'text-emerald-500' : stats.healthScore > 70 ? 'text-amber-500' : 'text-rose-500',
      bgColor: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800/80',
      isSpecial: false,
    },
    {
      title: "Temps Technique Économisé",
      value: `${stats.totalHoursSaved}h`,
      description: `ROI Estimé: ${Math.round(stats.totalHoursSaved * 75)} € de valeur RMM`,
      icon: Clock,
      color: 'text-indigo-300',
      bgColor: 'bg-indigo-950 border-indigo-900 dark:bg-indigo-950 dark:border-indigo-900',
      isSpecial: true,
    },
    {
      title: "Automatisations Exécutées",
      value: stats.totalAutomations.toString(),
      description: `Dont ${stats.proactiveRuns} résolutions proactives d'incidents`,
      icon: Cpu,
      color: 'text-indigo-600 dark:text-indigo-400',
      bgColor: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800/80',
      isSpecial: false,
    },
    {
      title: "Incidents Actifs",
      value: `${stats.openTickets + stats.inProgressTickets}`,
      description: `Total de ${stats.resolvedTickets} incidents résolus avec succès`,
      icon: AlertTriangle,
      color: (stats.openTickets + stats.inProgressTickets) > 5 ? 'text-amber-500' : 'text-slate-500',
      bgColor: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800/80',
      isSpecial: false,
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" id="dashboard-stats-grid">
      {cards.map((card, i) => {
        const Icon = card.icon;
        if (card.isSpecial) {
          return (
            <div 
              key={i} 
              className={`p-6 rounded-xl border ${card.bgColor} shadow-sm flex flex-col justify-between`}
              id={`kpi-card-${i}`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold text-indigo-300 tracking-wider uppercase mb-2">{card.title}</p>
                  <h3 className="text-3xl font-black text-white tracking-tight">{card.value}</h3>
                </div>
                <div className={`p-2.5 rounded-xl bg-indigo-900 shadow-sm ${card.color}`}>
                  <Icon size={20} />
                </div>
              </div>
              <p className="text-xs text-indigo-200 mt-4 leading-relaxed font-semibold">{card.description}</p>
            </div>
          );
        }

        return (
          <div 
            key={i} 
            className={`p-6 rounded-xl border ${card.bgColor} transition-all duration-300 shadow-sm hover:shadow flex flex-col justify-between`}
            id={`kpi-card-${i}`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 tracking-wider uppercase mb-2">{card.title}</p>
                <h3 className="text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">{card.value}</h3>
              </div>
              <div className={`p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 shadow-sm ${card.color}`}>
                <Icon size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-4 leading-relaxed">{card.description}</p>
          </div>
        );
      })}
    </div>
  );
}

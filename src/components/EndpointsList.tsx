import React, { useState } from 'react';
import { 
  Laptop, 
  Server, 
  Cpu, 
  HardDrive, 
  Signal, 
  Play, 
  ShieldAlert, 
  Clock,
  Search,
  X
} from 'lucide-react';
import { Endpoint } from '../types.ts';

interface EndpointsListProps {
  endpoints: Endpoint[];
  onSelectEndpoint: (epId: string) => void;
  onQuickFix: (epId: string, command: string, scriptId: string | null) => void;
}

export default function EndpointsList({ 
  endpoints, 
  onSelectEndpoint,
  onQuickFix
}: EndpointsListProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Helper to color status badges
  const getStatusBadge = (status: Endpoint['status']) => {
    switch (status) {
      case 'online':
        return 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400';
      case 'warning':
        return 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/20 dark:text-amber-400';
      case 'critical':
        return 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-950/20 dark:text-rose-400';
      case 'offline':
        return 'bg-slate-50 text-slate-600 border-slate-100 dark:bg-slate-900/60 dark:text-slate-400';
    }
  };

  // Helper for telemetry bars colors
  const getBarColor = (val: number) => {
    if (val > 85) return 'bg-rose-500';
    if (val > 70) return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  // Real-time filtering
  const filteredEndpoints = endpoints.filter(ep => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return true;

    const statusFrench = ep.status === 'online' ? 'en ligne' 
      : ep.status === 'offline' ? 'hors ligne' 
      : ep.status === 'warning' ? 'attention' 
      : ep.status === 'critical' ? 'critique' 
      : '';

    return (
      ep.hostname.toLowerCase().includes(query) ||
      ep.ipAddress.toLowerCase().includes(query) ||
      ep.status.toLowerCase().includes(query) ||
      statusFrench.includes(query)
    );
  });

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl shadow-sm overflow-hidden" id="endpoints-list-wrapper">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-slate-100">Parc de Postes Clients</h4>
          <p className="text-xs text-slate-500">Télémétrie en temps réel et contrôle des agents distants</p>
        </div>

        {/* Real-time Search Input */}
        <div className="relative w-full sm:w-80">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search size={14} className="text-slate-400 dark:text-slate-500" />
          </div>
          <input
            type="text"
            placeholder="Rechercher par hôte, IP ou statut..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse" id="endpoints-table">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <th className="py-4 px-6">Hôte / Machine</th>
              <th className="py-4 px-6">Client</th>
              <th className="py-4 px-6">Statut</th>
              <th className="py-4 px-6">OS / Version</th>
              <th className="py-4 px-6">Télémétrie</th>
              <th className="py-4 px-6">Dernière Connexion</th>
              <th className="py-4 px-6 text-right">Actions Proactives</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
            {endpoints.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-slate-400">Aucun poste client enregistré.</td>
              </tr>
            ) : filteredEndpoints.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-slate-400">Aucun poste de travail ne correspond à votre recherche.</td>
              </tr>
            ) : (
              filteredEndpoints.map(ep => {
                const isServer = ep.hostname.toLowerCase().includes('server');
                return (
                  <tr key={ep.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    {/* Hostname */}
                    <td className="py-4 px-6 font-medium text-slate-900 dark:text-slate-100">
                      <div className="flex items-center space-x-3">
                        <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-400">
                          {isServer ? <Server size={16} /> : <Laptop size={16} />}
                        </div>
                        <div>
                          <span className="font-semibold">{ep.hostname}</span>
                          <span className="block text-[10px] text-slate-400 font-mono">{ep.ipAddress}</span>
                        </div>
                      </div>
                    </td>

                    {/* Client Name */}
                    <td className="py-4 px-6 text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md text-slate-800 dark:text-slate-300">
                        {ep.clientName || `Client ${ep.clientId}`}
                      </span>
                    </td>

                    {/* Status badge */}
                    <td className="py-4 px-6">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${getStatusBadge(ep.status)}`}>
                        {ep.status}
                      </span>
                    </td>

                    {/* OS Version */}
                    <td className="py-4 px-6 text-slate-500 text-xs">
                      {ep.osVersion}
                    </td>

                    {/* Telemetries */}
                    <td className="py-4 px-6 text-slate-600 dark:text-slate-400">
                      {ep.status === 'offline' ? (
                        <span className="text-xs text-slate-400 font-mono italic">Non disponible</span>
                      ) : (
                        <div className="space-y-2 w-40">
                          {/* CPU */}
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="flex items-center text-slate-400">
                              <Cpu size={10} className="mr-1" /> CPU
                            </span>
                            <span className="font-semibold font-mono text-slate-800 dark:text-slate-300">{ep.cpuUsage}%</span>
                          </div>
                          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div className={`h-full ${getBarColor(ep.cpuUsage)}`} style={{ width: `${ep.cpuUsage}%` }} />
                          </div>

                          {/* RAM */}
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="flex items-center text-slate-400">
                              <Signal size={10} className="mr-1" /> RAM
                            </span>
                            <span className="font-semibold font-mono text-slate-800 dark:text-slate-300">{ep.ramUsage}%</span>
                          </div>
                          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div className={`h-full ${getBarColor(ep.ramUsage)}`} style={{ width: `${ep.ramUsage}%` }} />
                          </div>

                          {/* DISK */}
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="flex items-center text-slate-400">
                              <HardDrive size={10} className="mr-1" /> DISK
                            </span>
                            <span className="font-semibold font-mono text-slate-800 dark:text-slate-300">{ep.diskUsage}%</span>
                          </div>
                          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div className={`h-full ${getBarColor(ep.diskUsage)}`} style={{ width: `${ep.diskUsage}%` }} />
                          </div>
                        </div>
                      )}
                    </td>

                    {/* Last seen */}
                    <td className="py-4 px-6 text-slate-500 text-xs">
                      <div className="flex items-center space-x-1.5">
                        <Clock size={12} />
                        <span>{new Date(ep.lastSeen).toLocaleTimeString()}</span>
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        {/* Clear disk space quick fix */}
                        {ep.status !== 'offline' && ep.diskUsage > 75 && (
                          <button
                            onClick={() => onQuickFix(ep.id, 'Clear-RecycleBin -Force', 'a6666666-6666-6666-6666-666666666666')}
                            className="px-2 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center cursor-pointer"
                            title="Vider la corbeille système à distance"
                          >
                            <ShieldAlert size={12} className="mr-1 animate-bounce" />
                            Purge Disque
                          </button>
                        )}

                        <button
                          onClick={() => onSelectEndpoint(ep.id)}
                          className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900 text-xs font-semibold rounded-xl shadow-sm transition-all flex items-center space-x-1 cursor-pointer"
                        >
                          <Play size={12} />
                          <span>Console</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { 
  FileText, 
  Plus, 
  CheckCircle, 
  AlertCircle, 
  HelpCircle, 
  Activity, 
  ServerCrash,
  Play,
  TrendingUp,
  SlidersHorizontal,
  MessageSquare,
  Send,
  CornerDownRight
} from 'lucide-react';
import { Ticket, Endpoint, Client } from '../types.ts';

// Quick replies (snippets) for technical support
const QUICK_REPLIES = [
  {
    id: 'ack',
    label: 'Accuser réception',
    text: "Bonjour,\n\nNous avons bien pris en charge votre signalement concernant l'incident '{title}'. Notre équipe technique effectue actuellement les diagnostics sur votre poste {hostname}. Nous vous tenons informé."
  },
  {
    id: 'info',
    label: 'Demande d\'infos',
    text: "Bonjour,\n\nAfin d'approfondir notre analyse sur le poste {hostname}, pourriez-vous nous préciser si ce dysfonctionnement se produit de manière permanente ou uniquement lors du démarrage de certaines applications ? Merci."
  },
  {
    id: 'resolved_auto',
    label: 'Résolution (Auto)',
    text: "Bonjour,\n\nL'incident a été résolu avec succès à distance grâce à notre outil d'automatisation proactive RMM sur votre poste {hostname}. Aucun redémarrage n'est requis. Nous clôturons le ticket."
  },
  {
    id: 'scheduled',
    label: 'Intervention programmée',
    text: "Bonjour,\n\nAprès analyse des logs de télémétrie de votre poste {hostname}, un diagnostic physique ou matériel approfondi est nécessaire. Un technicien va vous contacter sous peu pour planifier une intervention."
  },
  {
    id: 'clean_disk',
    label: 'Nettoyage disque',
    text: "Bonjour,\n\nNous avons exécuté à distance une tâche de nettoyage système sur votre équipement {hostname}. Les fichiers temporaires ont été purgés, ce qui a résolu le problème de saturation. Tout est en ordre."
  }
];

interface TicketManagerProps {
  tickets: Ticket[];
  endpoints: Endpoint[];
  clients: Client[];
  onCreateTicket: (payload: any) => Promise<void>;
  onUpdateTicketStatus: (id: string, status: Ticket['status']) => Promise<void>;
  onQuickFix: (epId: string, command: string, scriptId: string | null) => void;
  loading: boolean;
}

export default function TicketManager({
  tickets,
  endpoints,
  clients,
  onCreateTicket,
  onUpdateTicketStatus,
  onQuickFix,
  loading
}: TicketManagerProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterDate, setFilterDate] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Quick replies states
  const [activeUpdateTicketId, setActiveUpdateTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [updateStatus, setUpdateStatus] = useState<Ticket['status']>('open');
  const [ticketReplies, setTicketReplies] = useState<Record<string, Array<{
    id: string;
    text: string;
    createdAt: Date;
    author: string;
  }>>>({});

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState<number | string>('');
  const [endpointId, setEndpointId] = useState<number | string>('');
  const [priority, setPriority] = useState<Ticket['priority']>('medium');
  const [category, setCategory] = useState<Ticket['category']>('system');
  const [submitting, setSubmitting] = useState(false);

  // Set default client if available
  React.useEffect(() => {
    if (clients.length > 0 && !clientId) {
      setClientId(clients[0].id);
    }
  }, [clients]);

  // Filtered endpoints for selected client in form
  const formFilteredEndpoints = endpoints.filter(
    ep => ep.clientId === clientId
  );

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !clientId) return;

    setSubmitting(true);
    try {
      await onCreateTicket({
        clientId: clientId,
        endpointId: endpointId || null,
        title,
        description,
        priority,
        category
      });
      setTitle('');
      setDescription('');
      setEndpointId('');
      setShowCreateModal(false);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const getPriorityStyle = (prio: Ticket['priority']) => {
    switch (prio) {
      case 'critical':
        return 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/20 dark:text-rose-400';
      case 'high':
        return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400';
      case 'medium':
        return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/20 dark:text-blue-400';
      case 'low':
        return 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-900 dark:text-slate-400';
    }
  };

  const getStatusIcon = (status: Ticket['status']) => {
    switch (status) {
      case 'open':
        return <HelpCircle size={16} className="text-amber-500" />;
      case 'in_progress':
        return <Activity size={16} className="text-indigo-500 animate-pulse" />;
      case 'resolved':
        return <CheckCircle size={16} className="text-emerald-500" />;
    }
  };

  // Filter and Sort logic
  const filteredTickets = tickets
    .filter(ticket => {
      const matchesStatus = filterStatus === 'all' || ticket.status === filterStatus;
      const matchesPriority = filterPriority === 'all' || ticket.priority === filterPriority;
      
      let matchesDate = true;
      if (filterDate !== 'all') {
        const ticketDate = new Date(ticket.createdAt);
        const now = new Date();
        const diffTime = Math.abs(now.getTime() - ticketDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (filterDate === 'today') {
          matchesDate = ticketDate.toDateString() === now.toDateString();
        } else if (filterDate === 'week') {
          matchesDate = diffDays <= 7;
        } else if (filterDate === 'month') {
          matchesDate = diffDays <= 30;
        }
      }
      
      return matchesStatus && matchesPriority && matchesDate;
    })
    .sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
    });

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl shadow-sm overflow-hidden" id="tickets-manager-wrapper">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between flex-wrap gap-4">
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-slate-100">Centre d'Incidents</h4>
          <p className="text-xs text-slate-500">Tickets de support client et intégration d'automatisations</p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer"
        >
          <Plus size={14} />
          <span>Créer un incident</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="px-6 py-3.5 bg-slate-50/50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between flex-wrap gap-3 text-xs">
        <div className="flex items-center flex-wrap gap-3">
          <div className="flex items-center space-x-2 mr-1">
            <SlidersHorizontal size={14} className="text-slate-400" />
            <span className="font-semibold text-slate-500">Filtrer par :</span>
          </div>
          {/* Status filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
          >
            <option value="all">Tous les Statuts</option>
            <option value="open">Nouveau / Ouvert</option>
            <option value="in_progress">En cours</option>
            <option value="resolved">Résolu</option>
          </select>

          {/* Priority filter */}
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
          >
            <option value="all">Toutes les Priorités</option>
            <option value="critical">Critique</option>
            <option value="high">Haute</option>
            <option value="medium">Moyenne</option>
            <option value="low">Basse</option>
          </select>

          {/* Date de création filter */}
          <select
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
          >
            <option value="all">Toutes les Dates</option>
            <option value="today">Créés aujourd'hui</option>
            <option value="week">Moins de 7 jours</option>
            <option value="month">Moins de 30 jours</option>
          </select>

          {/* Tri par date de création */}
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'desc' | 'asc')}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer font-medium"
          >
            <option value="desc">Récents en premier</option>
            <option value="asc">Anciens en premier</option>
          </select>
        </div>

        <div className="text-slate-400">
          Total : {filteredTickets.length} incidents correspondants
        </div>
      </div>

      {/* Tickets List */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800/60 max-h-[480px] overflow-y-auto">
        {loading ? (
          <div className="p-8 text-center text-slate-400">Chargement des tickets...</div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-12 text-center text-slate-500 space-y-2">
            <FileText size={32} className="mx-auto text-slate-300" />
            <p className="font-semibold text-sm">Aucun incident trouvé</p>
            <p className="text-xs text-slate-400">Aucun ticket ne correspond aux filtres sélectionnés.</p>
          </div>
        ) : (
          filteredTickets.map(ticket => {
            const isExpanded = activeUpdateTicketId === ticket.id;
            return (
              <div key={ticket.id} className="border-b border-slate-100 dark:border-slate-800/60 last:border-b-0">
                <div className="p-5 flex items-start justify-between hover:bg-slate-50/40 dark:hover:bg-slate-800/10 transition-all flex-wrap lg:flex-nowrap gap-4">
                  <div className="space-y-1.5 flex-1 min-w-[300px]">
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold tracking-wider uppercase ${getPriorityStyle(ticket.priority)}`}>
                        {ticket.priority}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                        {ticket.category}
                      </span>
                    </div>

                    <h5 className="font-semibold text-slate-900 dark:text-slate-100 text-sm flex items-center space-x-1.5">
                      <span>{ticket.title}</span>
                    </h5>

                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">{ticket.description}</p>

                    <div className="flex items-center space-x-3 text-[11px] text-slate-400 flex-wrap gap-y-1">
                      <span className="font-medium text-slate-500">Client : {ticket.clientName}</span>
                      {ticket.hostname && (
                        <span className="bg-slate-50 dark:bg-slate-950 px-1.5 py-0.5 border border-slate-200 dark:border-slate-800 rounded font-mono text-xs">
                          Poste: {ticket.hostname}
                        </span>
                      )}
                      <span>•</span>
                      <span>Créé le {new Date(ticket.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  {/* Status controls and actions */}
                  <div className="flex flex-col items-end space-y-3 shrink-0">
                    <div className="flex items-center space-x-2">
                      {getStatusIcon(ticket.status)}
                      <span className="text-xs font-semibold capitalize text-slate-700 dark:text-slate-300">
                        {ticket.status === 'in_progress' ? 'En cours' : ticket.status}
                      </span>
                    </div>

                    <div className="flex items-center space-x-2 flex-wrap gap-1.5 justify-end">
                      {/* Status buttons */}
                      {ticket.status === 'open' && (
                        <button
                          onClick={() => onUpdateTicketStatus(ticket.id, 'in_progress')}
                          className="px-2.5 py-1 text-xs font-semibold border border-indigo-200 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer"
                        >
                          Prendre en charge
                        </button>
                      )}
                      {ticket.status === 'in_progress' && (
                        <button
                          onClick={() => onUpdateTicketStatus(ticket.id, 'resolved')}
                          className="px-2.5 py-1 text-xs font-semibold border border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
                        >
                          Marquer Résolu
                        </button>
                      )}

                      {/* QUICK REPLY / DETAILED UPDATE BUTTON */}
                      <button
                        onClick={() => {
                          if (isExpanded) {
                            setActiveUpdateTicketId(null);
                          } else {
                            setActiveUpdateTicketId(ticket.id);
                            setReplyText('');
                            setUpdateStatus(ticket.status);
                          }
                        }}
                        className={`px-2.5 py-1 text-xs font-semibold border rounded-lg flex items-center space-x-1.5 transition-all cursor-pointer ${
                          isExpanded
                            ? 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900 text-indigo-700 dark:text-indigo-400'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <MessageSquare size={11} />
                        <span>Répondre & Mettre à jour</span>
                      </button>

                      {/* PROACTIVE AUTOMATION BUTTON! */}
                      {ticket.status === 'in_progress' && ticket.endpointId && (
                        <button
                          onClick={() => {
                            // Quick Proactive Fix triggering gpupdate or sfc scannow based on categories
                            let cmd = 'gpupdate /force';
                            let sId = 'a1111111-1111-1111-1111-111111111111';
                            if (ticket.category === 'system' && ticket.title.includes('RAM')) {
                              cmd = 'Clear-RecycleBin -Force';
                              sId = 'a6666666-6666-6666-6666-666666666666';
                            } else if (ticket.category === 'system' && ticket.title.includes('explor')) {
                              cmd = 'taskkill /f /im explorer.exe && start explorer.exe';
                              sId = 'a1111111-1111-1111-1111-111111111111';
                            } else if (ticket.category === 'system') {
                              cmd = 'sfc /scannow';
                              sId = 'a2222222-2222-2222-2222-222222222222';
                            } else if (ticket.category === 'network') {
                              cmd = 'ipconfig /flushdns';
                              sId = 'a3333333-3333-3333-3333-333333333333';
                            }
                            onQuickFix(ticket.endpointId, cmd, sId);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center space-x-1 shadow-sm cursor-pointer"
                        >
                          <Play size={10} />
                          <span>Correction Proactive</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expanded Update Form with Quick Replies (Snippets) */}
                {isExpanded && (
                  <div className="bg-slate-50/50 dark:bg-slate-950/40 p-5 border-t border-slate-100 dark:border-slate-800/60 flex flex-col gap-5">
                    
                    {/* Discussion History */}
                    <div className="space-y-3">
                      <span className="text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase flex items-center gap-1.5">
                        <Activity size={10} /> Fil de discussion / Historique
                      </span>
                      <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-1">
                        {/* System creation note */}
                        <div className="bg-slate-100/60 dark:bg-slate-800/30 p-2.5 rounded-lg border border-slate-200/40 dark:border-slate-800/30 text-[11px] text-slate-500 flex items-start gap-1.5">
                          <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full mt-1.5 shrink-0 animate-pulse"></span>
                          <div className="flex-1">
                            <p className="font-semibold text-slate-700 dark:text-slate-300">Système RMM Autonome</p>
                            <p className="mt-0.5 text-slate-500">Signalement de l'incident "{ticket.title}" enregistré avec succès. En attente de l'analyse d'un technicien.</p>
                            <p className="text-[9px] text-slate-400 mt-1">{new Date(ticket.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                          </div>
                        </div>

                        {/* Custom comments/responses */}
                        {(ticketReplies[ticket.id] || []).map((reply) => (
                          <div key={reply.id} className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-indigo-100 dark:border-indigo-900/40 text-[11px] text-slate-700 dark:text-slate-300 flex items-start gap-1.5 ml-4 shadow-sm">
                            <CornerDownRight size={10} className="text-indigo-500 mt-1 shrink-0" />
                            <div className="flex-1">
                              <p className="font-bold text-indigo-600 dark:text-indigo-400">{reply.author}</p>
                              <p className="mt-0.5 leading-relaxed whitespace-pre-line">{reply.text}</p>
                              <p className="text-[9px] text-slate-400 mt-1">
                                {reply.createdAt.toLocaleDateString()} à {reply.createdAt.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Quick Replies (Snippets Selection) */}
                    <div className="space-y-2">
                      <span className="text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase block">
                        Insérer un modèle de réponse rapide (Snippets)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_REPLIES.map((reply) => (
                          <button
                            key={reply.id}
                            type="button"
                            onClick={() => {
                              const interpolatedText = reply.text
                                .replace('{title}', ticket.title)
                                .replace('{hostname}', ticket.hostname || 'votre poste');
                              setReplyText(interpolatedText);
                            }}
                            className="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 rounded-lg text-[10.5px] text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/20 transition-all cursor-pointer font-medium"
                          >
                            {reply.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* New message compose form */}
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase mb-1.5">
                          Rédiger le message de réponse / Notes
                        </label>
                        <textarea
                          rows={3}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Saisissez une réponse au client ou complétez le modèle inséré..."
                          className="w-full text-xs border border-slate-200 dark:border-slate-800/80 rounded-xl px-3 py-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        {/* Status dropdown */}
                        <div className="flex items-center space-x-2 text-xs">
                          <span className="text-slate-500 dark:text-slate-400 font-medium">Changer le statut du ticket :</span>
                          <select
                            value={updateStatus}
                            onChange={(e) => setUpdateStatus(e.target.value as Ticket['status'])}
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1 text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer text-xs font-semibold"
                          >
                            <option value="open">Nouveau / Ouvert</option>
                            <option value="in_progress">En cours</option>
                            <option value="resolved">Résolu / Clos</option>
                          </select>
                        </div>

                        {/* Submit actions */}
                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={() => setActiveUpdateTicketId(null)}
                            className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            Annuler
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!replyText.trim()) return;
                              
                              // Save reply to timeline
                              const newReply = {
                                id: Date.now().toString(),
                                text: replyText,
                                createdAt: new Date(),
                                author: 'Technicien Support Helpdesk'
                              };
                              
                              setTicketReplies(prev => ({
                                ...prev,
                                [ticket.id]: [...(prev[ticket.id] || []), newReply]
                              }));

                              // If status changed, trigger status update
                              if (updateStatus !== ticket.status) {
                                await onUpdateTicketStatus(ticket.id, updateStatus);
                              }
                              
                              // Clear draft response
                              setReplyText('');
                            }}
                            disabled={!replyText.trim()}
                            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-sm transition-all cursor-pointer"
                          >
                            <Send size={12} />
                            <span>Envoyer la réponse</span>
                          </button>
                        </div>
                      </div>
                    </div>

                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* CREATE INCIDENT MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
              <h4 className="font-bold text-slate-900 dark:text-slate-100">Déclarer un nouvel incident</h4>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-sm">
              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Titre de l'incident</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ex: Saturation disque dur ou Lenteurs critiques..."
                  className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 focus:ring-1 focus:ring-indigo-500 bg-transparent text-slate-950 dark:text-slate-100"
                />
              </div>

              {/* Client Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Client concerné</label>
                <select
                  required
                  value={clientId}
                  onChange={(e) => {
                    setClientId(e.target.value);
                    setEndpointId('');
                  }}
                  className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 focus:ring-1 focus:ring-indigo-500 bg-transparent text-slate-950 dark:text-slate-100"
                >
                  <option value="">Sélectionnez un client...</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Endpoint Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Poste concerné (Optionnel)</label>
                <select
                  value={endpointId}
                  onChange={(e) => setEndpointId(e.target.value)}
                  className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 focus:ring-1 focus:ring-indigo-500 bg-transparent text-slate-950 dark:text-slate-100"
                  disabled={!clientId}
                >
                  <option value="">-- Aucun poste --</option>
                  {formFilteredEndpoints.map(ep => (
                    <option key={ep.id} value={ep.id}>{ep.hostname} ({ep.ipAddress})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Priority */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Priorité</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 focus:ring-1 focus:ring-indigo-500 bg-transparent text-slate-950 dark:text-slate-100"
                  >
                    <option value="low">Basse</option>
                    <option value="medium">Moyenne</option>
                    <option value="high">Haute</option>
                    <option value="critical">Critique</option>
                  </select>
                </div>

                {/* Category */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Catégorie</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 focus:ring-1 focus:ring-indigo-500 bg-transparent text-slate-950 dark:text-slate-100"
                  >
                    <option value="system">Système / Windows</option>
                    <option value="network">Réseau / DNS</option>
                    <option value="security">Sécurité / Pare-feu</option>
                    <option value="software">Logiciel</option>
                    <option value="hardware">Matériel</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Description détaillée</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Décrivez les symptômes et l'impact..."
                  className="w-full border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 focus:ring-1 focus:ring-indigo-500 bg-transparent text-slate-950 dark:text-slate-100"
                />
              </div>

              {/* Buttons */}
              <div className="flex items-center justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-800 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 shadow-sm cursor-pointer"
                >
                  {submitting ? 'Création...' : 'Déclarer l\'incident'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

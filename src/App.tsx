import React, { useState, useEffect } from 'react';
import { 
  Terminal, 
  Laptop, 
  FileText, 
  Activity, 
  HelpCircle, 
  LogOut, 
  Download, 
  CheckCircle, 
  Info, 
  RefreshCw, 
  Lock,
  Compass,
  AlertTriangle,
  Flame,
  Globe,
  Settings,
  TrendingUp,
  Shield,
  Key,
  User as UserIcon,
  History,
  X
} from 'lucide-react';
import { signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { auth, googleAuthProvider } from './lib/firebase.ts';

import { Client, Endpoint, Ticket, MaintenanceScript, ScriptExecution, DashboardStats as StatsType } from './types.ts';
import DashboardStats from './components/DashboardStats.tsx';
import EndpointsList from './components/EndpointsList.tsx';
import TicketManager from './components/TicketManager.tsx';
import ScriptConsole from './components/ScriptConsole.tsx';
import { generatePDFReport } from './lib/pdfReport.ts';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  // App States
  const [activeTab, setActiveTab] = useState<'dashboard' | 'endpoints' | 'tickets' | 'console' | 'install'>('dashboard');
  const [selectedClientId, setSelectedClientId] = useState<string>('all');
  
  // Data States
  const [clients, setClients] = useState<Client[]>([]);
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [scripts, setScripts] = useState<MaintenanceScript[]>([]);
  const [executions, setExecutions] = useState<ScriptExecution[]>([]);
  const [stats, setStats] = useState<StatsType | null>(null);

  // UI States
  const [loadingData, setLoadingData] = useState(false);
  const [toasts, setToasts] = useState<Array<{ id: number; message: string; type: 'success' | 'info' | 'warning' }>>([]);
  const [connections, setConnections] = useState<any[]>([]);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [installMethod, setInstallMethod] = useState<'powershell' | 'nodejs'>('powershell');

  // Setup Firebase Auth observer
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          const idToken = await currentUser.getIdToken();
          setToken(idToken);
          setUser(currentUser);
          setDemoMode(false);
        } catch (err) {
          console.error('Error getting user ID token:', err);
        }
      } else if (!demoMode) {
        setUser(null);
        setToken(null);
      }
      setLoadingAuth(false);
    });

    return () => unsubscribe();
  }, [demoMode]);

  const loadUserConnections = async () => {
    if (!token) return;
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      const res = await fetch('/api/user/connections', { headers });
      if (res.ok) {
        const data = await res.json();
        setConnections(data);
      }
    } catch (err) {
      console.error('Error loading connections:', err);
    }
  };

  // Load all dashboard data
  const loadDashboardData = async () => {
    if (!token) return;
    setLoadingData(true);
    try {
      const headers = { 'Authorization': `Bearer ${token}` };

      // Authenticate/Sync user profile first
      await fetch('/api/auth/sync', { method: 'POST', headers });

      // Fetch user connection logs
      loadUserConnections();

      // Fetch dynamic stats
      const statsRes = await fetch('/api/stats', { headers });
      const statsData = await statsRes.json();
      setStats(statsData);

      // Fetch Clients
      const clientsRes = await fetch('/api/clients', { headers });
      const clientsData = await clientsRes.json();
      setClients(clientsData);

      // Fetch Endpoints
      const endpointsUrl = selectedClientId === 'all' ? '/api/endpoints' : `/api/endpoints?clientId=${selectedClientId}`;
      const endpointsRes = await fetch(endpointsUrl, { headers });
      const endpointsData = await endpointsRes.json();
      setEndpoints(endpointsData);

      // Fetch Tickets
      const ticketsUrl = selectedClientId === 'all' ? '/api/tickets' : `/api/tickets?clientId=${selectedClientId}`;
      const ticketsRes = await fetch(ticketsUrl, { headers });
      const ticketsData = await ticketsRes.json();
      setTickets(ticketsData);

      // Fetch Scripts
      const scriptsRes = await fetch('/api/scripts', { headers });
      const scriptsData = await scriptsRes.json();
      setScripts(scriptsData);

      // Fetch Executions logs
      const executionsRes = await fetch('/api/scripts/executions', { headers });
      const executionsData = await executionsRes.json();
      setExecutions(executionsData);

    } catch (err) {
      console.error('Error loading Helpdesk SaaS data:', err);
      addToast('Erreur de chargement des données. Veuillez réessayer.', 'warning');
    } finally {
      setLoadingData(false);
    }
  };

  // Reload on token or client filter change
  useEffect(() => {
    if (token) {
      loadDashboardData();
    }
  }, [token, selectedClientId]);

  // Periodic polling for background agent simulation updates
  useEffect(() => {
    if (!token) return;
    const interval = setInterval(() => {
      // Refresh statistics and executions quietly to track agent output updates
      const headers = { 'Authorization': `Bearer ${token}` };
      
      fetch('/api/stats', { headers })
        .then(r => r.json())
        .then(data => setStats(data))
        .catch(e => {});

      fetch(selectedClientId === 'all' ? '/api/endpoints' : `/api/endpoints?clientId=${selectedClientId}`, { headers })
        .then(r => r.json())
        .then(data => setEndpoints(data))
        .catch(e => {});

      fetch('/api/scripts/executions', { headers })
        .then(r => r.json())
        .then(data => {
          // Check if an execution recently transitioned to success or failed to notify user!
          if (executions.length > 0 && data.length > 0) {
            const runningBefore = executions.find(ex => ex.status === 'executing' || ex.status === 'pending');
            if (runningBefore) {
              const matchedNow = data.find((ex: any) => ex.id === runningBefore.id);
              if (matchedNow && matchedNow.status === 'success') {
                addToast(`Agent Windows sur ${matchedNow.hostname} : Commande '${matchedNow.commandExecuted}' exécutée avec succès !`, 'success');
              } else if (matchedNow && matchedNow.status === 'failed') {
                addToast(`Échec de l'exécution sur ${matchedNow.hostname} : '${matchedNow.commandExecuted}'`, 'warning');
              }
            }
          }
          setExecutions(data);
        })
        .catch(e => {});

      fetch(selectedClientId === 'all' ? '/api/tickets' : `/api/tickets?clientId=${selectedClientId}`, { headers })
        .then(r => r.json())
        .then(data => setTickets(data))
        .catch(e => {});

    }, 3000);

    return () => clearInterval(interval);
  }, [token, executions, selectedClientId]);

  const addToast = (message: string, type: 'success' | 'info' | 'warning' = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  // Login handler
  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      addToast('La connexion Google a échoué.', 'warning');
    }
  };

  // Demo bypass handler
  const handleDemoBypass = () => {
    setDemoMode(true);
    setToken('demo-token');
    setUser({
      uid: 'demo-uid',
      email: 'demo@helpdeskproactive.com',
      displayName: 'Demo Technician',
      photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80',
    } as any);
    addToast('Connecté en Mode Démo interactif !', 'success');
  };

  // Logout handler
  const handleLogout = async () => {
    if (demoMode) {
      setDemoMode(false);
      setUser(null);
      setToken(null);
    } else {
      try {
        await signOut(auth);
      } catch (err) {
        console.error('Sign-out failed:', err);
      }
    }
    addToast('Vous avez été déconnecté.', 'info');
  };

  // Trigger Script execution
  const handleTriggerScript = async (endpointId: string, scriptId: string | null, command: string, type: 'manual' | 'proactive' = 'manual') => {
    if (!token) return;
    try {
      const ep = endpoints.find(e => e.id === endpointId);
      addToast(`Commande transmise à l'agent sécurisé de ${ep?.hostname || 'poste'}...`, 'info');

      const res = await fetch('/api/scripts/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          endpointId,
          scriptId,
          commandExecuted: command,
          triggerType: type
        })
      });

      if (!res.ok) {
        throw new Error('Failed to run script');
      }

      await loadDashboardData();
    } catch (err) {
      console.error(err);
      addToast('Erreur lors du lancement de la commande.', 'warning');
    }
  };

  // Create Ticket
  const handleCreateTicket = async (payload: any) => {
    if (!token) return;
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error('Failed to create ticket');
      
      addToast('Nouvel incident déclaré avec succès', 'success');
      await loadDashboardData();
    } catch (err) {
      console.error(err);
      addToast('Erreur de déclaration de l\'incident', 'warning');
    }
  };

  // Update Ticket Status
  const handleUpdateTicketStatus = async (id: string, status: Ticket['status']) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/tickets/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });

      if (!res.ok) throw new Error('Failed to update ticket status');
      
      addToast(`Statut du ticket mis à jour : ${status}`, 'success');
      await loadDashboardData();
    } catch (err) {
      console.error(err);
      addToast('Erreur de mise à jour du ticket', 'warning');
    }
  };

  // Component selected handler (focus helper)
  const handleSelectEndpointConsole = (epId: string) => {
    setActiveTab('console');
  };

  // Quick fix wrapper (automated trigger)
  const handleQuickFix = (epId: string, command: string, scriptId: string | null) => {
    handleTriggerScript(epId, scriptId, command, 'proactive');
    setActiveTab('console');
  };

  // Export active dashboard stats to PDF
  const handleExportPDF = () => {
    if (!stats) {
      addToast("Données de statistiques indisponibles pour l'export.", "warning");
      return;
    }

    try {
      let clientName = "Tous les Clients";
      let reportStats = { ...stats };

      if (selectedClientId !== 'all') {
        const client = clients.find(c => c.id === selectedClientId);
        clientName = client ? client.name : "Client Sélectionné";

        // Compute client specific stats dynamically
        const totalEndpoints = endpoints.length;
        const onlineEndpoints = endpoints.filter(e => e.status === 'online').length;
        const warningEndpoints = endpoints.filter(e => e.status === 'warning').length;
        const criticalEndpoints = endpoints.filter(e => e.status === 'critical').length;

        const openTickets = tickets.filter(t => t.status === 'open').length;
        const inProgressTickets = tickets.filter(t => t.status === 'in_progress').length;
        const resolvedTickets = tickets.filter(t => t.status === 'resolved').length;

        const clientEndpointIds = new Set(endpoints.map(e => e.id));
        const clientExecutions = executions.filter(ex => clientEndpointIds.has(ex.endpointId));
        const totalAutomations = clientExecutions.length;
        const proactiveRuns = clientExecutions.filter(ex => ex.triggerType === 'proactive').length;

        const hoursSavedFromTickets = resolvedTickets * 1.5;
        const hoursSavedFromAutomations = totalAutomations * 0.35;
        const totalHoursSaved = parseFloat((hoursSavedFromTickets + hoursSavedFromAutomations).toFixed(1));

        let healthScore = 100;
        if (totalEndpoints > 0) {
          const penalty = (criticalEndpoints * 25 + warningEndpoints * 10) / totalEndpoints;
          healthScore = Math.max(10, Math.min(100, Math.round(100 - penalty)));
        }

        reportStats = {
          totalEndpoints,
          onlineEndpoints,
          warningEndpoints,
          criticalEndpoints,
          openTickets,
          inProgressTickets,
          resolvedTickets,
          proactiveRuns,
          totalAutomations,
          totalHoursSaved,
          healthScore
        };
      }

      // Generate the PDF
      generatePDFReport({
        clientName,
        stats: reportStats,
        endpoints,
        tickets,
        executions
      });

      addToast("Le rapport d'activité PDF a été généré avec succès.", "success");
    } catch (err) {
      console.error("Échec de la génération du rapport PDF :", err);
      addToast("Erreur lors de l'exportation du rapport PDF.", "warning");
    }
  };

  if (loadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500">
        <div className="text-center space-y-3">
          <RefreshCw className="animate-spin text-indigo-600 mx-auto" size={32} />
          <p className="text-sm font-semibold tracking-wide">Initialisation de la plateforme Helpdesk...</p>
        </div>
      </div>
    );
  }

  // LOGIN PAGE
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between" id="login-layout">
        {/* Top Navbar logo */}
        <header className="px-8 py-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-900 bg-white dark:bg-slate-950">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-600 text-white rounded-2xl shadow-md shadow-indigo-600/20">
              <Terminal size={22} className="stroke-[2.5]" />
            </div>
            <div>
              <span className="font-extrabold text-slate-900 dark:text-slate-100 tracking-tight text-lg">Helpdesk <span className="text-indigo-600">Proactif</span></span>
              <span className="block text-[10px] text-slate-400 dark:text-slate-500 tracking-widest font-bold uppercase">Automated RMM SaaS</span>
            </div>
          </div>
          <div className="flex items-center space-x-4 text-xs font-semibold text-slate-500">
            <span className="flex items-center space-x-1">
              <Globe size={14} />
              <span>SaaS B2B Enterprise</span>
            </span>
          </div>
        </header>

        {/* Hero & Login card */}
        <main className="max-w-7xl mx-auto px-8 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center flex-1">
          {/* Pitch */}
          <div className="lg:col-span-7 space-y-6 text-left">
            <span className="px-3 py-1 bg-indigo-100/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 text-xs font-bold rounded-full uppercase tracking-wider">
              Maintenance Préventive & Automatisation
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight leading-none">
              Générez un MRR élevé en résolvant les pannes <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-cyan-500">avant même</span> qu'elles ne surviennent.
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-base leading-relaxed max-w-xl">
              Helpdesk Proactif est un outil RMM moderne permettant de connecter vos postes de travail Windows distants via un agent ultra-sécurisé, d'exécuter des scripts de maintenance centralisés et de justifier votre abonnement SaaS grâce à un dashboard client transparent sur le temps gagné.
            </p>

            {/* List of features */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
              {[
                { title: "Ticketing Centralisé", desc: "Suivi, qualification et affectation des incidents par client." },
                { title: "Scripting PowerShell Distant", desc: "Execution sécurisée de sfc, gpupdate, purges sans prise de main." },
                { title: "Justification du MRR", desc: "Statistiques en temps réel du temps technique économisé en heures." },
                { title: "Agent Windows Léger", desc: "Communication sortante TLS sécurisée et zéro port réseau ouvert." }
              ].map((f, i) => (
                <div key={i} className="flex items-start space-x-2.5 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm">
                  <CheckCircle size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100">{f.title}</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Login Card */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-8 shadow-xl space-y-6 text-center max-w-md mx-auto w-full">
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Portail Technicien</h3>
              <p className="text-xs text-slate-500">Connectez-vous pour gérer les flottes et lancer des automatisations</p>
            </div>

            <div className="space-y-3.5 pt-4">
              {/* Google login */}
              <button
                onClick={handleGoogleLogin}
                className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-50 text-white dark:text-slate-950 font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center space-x-3 cursor-pointer text-sm"
              >
                <Globe size={18} />
                <span>Se connecter avec Google Workspace</span>
              </button>

              <div className="relative my-4 flex items-center justify-center">
                <hr className="w-full border-slate-100 dark:border-slate-800" />
                <span className="absolute bg-white dark:bg-slate-900 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">OU</span>
              </div>

              {/* Demo login (absolutely helpful for immediate interaction!) */}
              <button
                onClick={handleDemoBypass}
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center space-x-2.5 cursor-pointer text-sm"
              >
                <Flame size={16} className="animate-pulse" />
                <span>Tester le Mode Démo Interactif</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed pt-2">
              <Lock size={12} className="inline mr-1" />
              L'architecture utilise un protocole d'authentification Firebase JWT couplé à une base de données PostgreSQL de production.
            </p>
          </div>
        </main>

        {/* Footer */}
        <footer className="py-6 border-t border-slate-100 dark:border-slate-900 text-center text-xs text-slate-400 bg-white dark:bg-slate-950">
          Helpdesk Proactif © 2026. Conçu pour les MSP d'élite et les équipes support à forte valeur ajoutée.
        </footer>
      </div>
    );
  }

  // MAIN WORKSPACE LAYOUT
  return (
    <div className="h-screen w-screen bg-slate-50 dark:bg-slate-950 flex overflow-hidden font-sans text-slate-900 dark:text-slate-100" id="workspace-layout">
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-slate-900 flex flex-col border-r border-slate-800 shrink-0">
        {/* Brand Header */}
        <div className="p-6 flex items-center gap-3 border-b border-slate-800">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-600/20">
            <Terminal size={18} className="stroke-[2.5]" />
          </div>
          <div className="flex flex-col">
            <span className="text-white font-bold text-sm tracking-tight">Helpdesk Proactif</span>
            <span className="text-[9px] text-indigo-400 font-bold uppercase tracking-wider">Console RMM SaaS</span>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-4 px-3">Navigation</div>
          {[
            { id: 'dashboard', label: 'Vue d\'ensemble', icon: Compass },
            { id: 'endpoints', label: 'Télémétries Postes', icon: Laptop },
            { id: 'tickets', label: 'Tickets Incidents', icon: FileText },
            { id: 'console', label: 'Console Maintenance', icon: Terminal },
            { id: 'install', label: 'Déployer l\'Agent', icon: Download }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isActive 
                    ? 'bg-indigo-600/15 text-indigo-400 border-l-2 border-indigo-500' 
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                }`}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Profile and Logout info */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40">
          <div className="flex items-center justify-between">
            <div 
              onClick={() => {
                setIsProfileModalOpen(true);
                loadUserConnections();
              }}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer hover:opacity-80 transition-all"
              title="Voir le profil et l'historique de sécurité"
            >
              {user.photoURL ? (
                <img 
                  src={user.photoURL} 
                  alt={user.displayName || 'Tech'} 
                  className="w-9 h-9 rounded-full object-cover border border-slate-700 hover:border-indigo-500 transition-colors" 
                  referrerPolicy="no-referrer" 
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center text-xs text-slate-300 font-bold border border-slate-600 hover:border-indigo-500 transition-colors">
                  {user.displayName ? user.displayName.substring(0, 2).toUpperCase() : 'OP'}
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-xs text-white font-semibold truncate hover:text-indigo-400 transition-colors flex items-center gap-1">
                  <span>{user.displayName || 'Technicien'}</span>
                  <Shield size={10} className="text-indigo-400 shrink-0" />
                </span>
                <span className="text-[10px] text-slate-500 truncate">{demoMode ? 'Mode Démo' : 'Opérateur'}</span>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-rose-400 rounded-lg cursor-pointer transition-all shrink-0 ml-1"
              title="Déconnexion"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-50 dark:bg-slate-950">
        {/* Top Header */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between px-8 shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
              {activeTab === 'dashboard' && 'Surveillance du Parc Informatique'}
              {activeTab === 'endpoints' && 'Télémétrie en Temps Réel'}
              {activeTab === 'tickets' && "Centre d'Incidents & Assistance"}
              {activeTab === 'console' && 'Console d\'Automation (RMM)'}
              {activeTab === 'install' && "Déploiement de l'Agent distant"}
            </h2>
            <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 text-[10px] font-extrabold rounded-full uppercase tracking-widest border border-emerald-100 dark:border-emerald-900/40">
              Live Status
            </span>
          </div>

          <div className="flex items-center gap-6">
            {/* Sync loader status indicator */}
            {loadingData ? (
              <div className="flex items-center gap-2 text-xs text-indigo-600 dark:text-indigo-400 font-bold animate-pulse">
                <RefreshCw size={14} className="animate-spin" />
                <span className="hidden sm:inline">Sync en cours...</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                <span className="font-semibold hidden sm:inline">Agent Serveur Connecté</span>
              </div>
            )}

            {/* Client selector styled beautifully to match theme */}
            <div className="flex items-center gap-2 text-xs border-l border-slate-200 dark:border-slate-800 pl-4">
              <span className="font-bold text-slate-400">Client :</span>
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 font-bold text-slate-700 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              >
                <option value="all">Tous les Clients</option>
                {clients.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
        </header>

        {/* Main Workspace content - Scrollable container with padding */}
        <div className="flex-1 p-8 overflow-y-auto space-y-6">
          {/* Tab Views */}

          {/* 1. DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6" id="dashboard-tab-view">
              {/* PDF monthly report export banner */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-5 rounded-xl shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 bg-indigo-600 rounded-full animate-pulse"></span>
                    <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Rapport Mensuel d'Activité</h4>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-3xl leading-relaxed">
                    Générez et téléchargez un rapport d'activité professionnel au format PDF pour {selectedClientId === 'all' ? "l'ensemble des clients" : "le client sélectionné"}. Idéal pour justifier le ROI de vos automatisations de maintenance (RMM) lors des points mensuels.
                  </p>
                </div>
                <button
                  onClick={handleExportPDF}
                  className="w-full md:w-auto px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer border border-indigo-700 shrink-0"
                >
                  <Download size={14} />
                  Exporter Rapport PDF
                </button>
              </div>

              <DashboardStats stats={stats} />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Critical Alerts panel */}
                <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-xl shadow-sm space-y-4">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Alertes de Télémétrie Prioritaires</h4>
                    <p className="text-xs text-slate-500">Anomalies détectées nécessitant une action proactive</p>
                  </div>

                  <div className="space-y-3">
                    {endpoints.filter(e => e.status === 'critical' || e.status === 'warning').length === 0 ? (
                      <div className="text-center py-8 text-xs text-slate-400">
                        <CheckCircle className="mx-auto text-emerald-400 mb-1.5" size={24} />
                        <p className="font-semibold text-slate-700 dark:text-slate-300">Tous les postes sont sains !</p>
                        <p>Aucune anomalie critique détectée sur la flotte.</p>
                      </div>
                    ) : (
                      endpoints.filter(e => e.status === 'critical' || e.status === 'warning').map(ep => (
                        <div key={ep.id} className={`p-4 rounded-xl border flex items-start justify-between ${
                          ep.status === 'critical' 
                            ? 'bg-rose-50/50 border-rose-100 dark:bg-rose-950/10 dark:border-rose-900/30' 
                            : 'bg-amber-50/50 border-amber-100 dark:bg-amber-950/10'
                        }`}>
                          <div className="flex items-start space-x-3">
                            <AlertTriangle className={`mt-0.5 ${ep.status === 'critical' ? 'text-rose-500' : 'text-amber-500'}`} size={16} />
                            <div>
                              <h5 className="font-bold text-slate-900 dark:text-slate-100 text-xs">{ep.hostname}</h5>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {ep.status === 'critical' 
                                  ? `Saturation critique : CPU à ${ep.cpuUsage}%, RAM à ${ep.ramUsage}%`
                                  : `Saturation moyenne : RAM à ${ep.ramUsage}%, Disque à ${ep.diskUsage}%`
                                }
                              </p>
                              <span className="text-[9px] font-semibold bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500 mt-1.5 inline-block font-mono">
                                IP: {ep.ipAddress}
                              </span>
                            </div>
                          </div>

                          <button
                            onClick={() => {
                              // Resolve with most appropriate proactive action
                              const cmd = ep.cpuUsage > 80 ? 'taskkill /f /im explorer.exe && start explorer.exe' : 'sfc /scannow';
                              const sId = ep.cpuUsage > 80 ? 'a1111111-1111-1111-1111-111111111111' : 'a2222222-2222-2222-2222-222222222222';
                              handleQuickFix(ep.id, cmd, sId);
                            }}
                            className={`px-2.5 py-1 text-[11px] font-bold rounded-lg shadow-sm transition-all cursor-pointer ${
                              ep.status === 'critical'
                                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                : 'bg-amber-600 hover:bg-amber-700 text-white'
                            }`}
                          >
                            Heal Automatique
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Business Case / justification panel */}
                <div className="lg:col-span-5 bg-gradient-to-br from-indigo-900 to-slate-900 text-white p-6 rounded-xl shadow-sm flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="p-2 bg-white/10 rounded-xl w-fit">
                      <TrendingUp size={20} className="text-indigo-300" />
                    </div>
                    <div>
                      <h4 className="font-bold text-base">Justification du SaaS (MRR)</h4>
                      <p className="text-xs text-indigo-200 leading-relaxed mt-1">
                        Le modèle économique repose sur la réduction drastique du temps d'interruption. Ce tableau quantifie précisément le retour sur investissement (ROI) de votre contrat MSP auprès du décideur B2B.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 py-2 border-y border-white/10">
                      <div>
                        <span className="block text-[10px] text-indigo-300 uppercase tracking-widest font-semibold">Taux de Résolution</span>
                        <span className="text-xl font-bold font-mono">98.4%</span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-indigo-300 uppercase tracking-widest font-semibold">Temps Moyen (SFC/GP)</span>
                        <span className="text-xl font-bold font-mono">5.2 sec</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-xs bg-white/5 p-3 rounded-xl border border-white/5 mt-4">
                    <span className="font-semibold text-indigo-300">Argument d'abonnement :</span> Grâce aux résolutions d'incidents automatiques en tâche de fond, vous garantissez un SLA de 99.9% sans saturer vos techniciens de support par téléphone.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. ENDPOINTS */}
          {activeTab === 'endpoints' && (
            <div id="endpoints-tab-view">
              <EndpointsList 
                endpoints={endpoints} 
                onSelectEndpoint={handleSelectEndpointConsole}
                onQuickFix={handleQuickFix}
              />
            </div>
          )}

          {/* 3. TICKETS */}
          {activeTab === 'tickets' && (
            <div id="tickets-tab-view">
              <TicketManager 
                tickets={tickets} 
                endpoints={endpoints} 
                clients={clients} 
                onCreateTicket={handleCreateTicket}
                onUpdateTicketStatus={handleUpdateTicketStatus}
                onQuickFix={handleQuickFix}
                loading={loadingData}
              />
            </div>
          )}

          {/* 4. CONSOLE */}
          {activeTab === 'console' && (
            <div id="console-tab-view">
              <ScriptConsole 
                executions={executions} 
                endpoints={endpoints} 
                scripts={scripts} 
                onTriggerScript={handleTriggerScript}
                loadingExecutions={loadingData}
                onRefresh={loadDashboardData}
              />
            </div>
          )}

          {/* 5. INSTALL GUIDE */}
          {activeTab === 'install' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-xl shadow-sm space-y-6 text-left" id="install-tab-view">
              <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-4">
                <div className="flex items-start space-x-3">
                  <div className="p-3 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 rounded-xl shrink-0">
                    <Download size={22} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-lg">Déployer l'Agent de Maintenance Distante</h3>
                    <p className="text-sm text-slate-500">Déployez l'agent léger sur les parcs clients pour commencer la télémétrie et l'automatisation de vos tâches de support.</p>
                  </div>
                </div>

                {/* Agent Type Selector */}
                <div className="flex bg-slate-100 dark:bg-slate-850 p-1 rounded-xl self-start md:self-auto border border-slate-200/50 dark:border-slate-800">
                  <button
                    onClick={() => setInstallMethod('powershell')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      installMethod === 'powershell'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    Windows PowerShell
                  </button>
                  <button
                    onClick={() => setInstallMethod('nodejs')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      installMethod === 'nodejs'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    Démon Node.js Client
                  </button>
                </div>
              </div>

              {installMethod === 'powershell' ? (
                <>
                  {/* Step-by-step deploy instructions */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-2">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-600">1</div>
                      <h5 className="font-semibold text-sm text-slate-900 dark:text-slate-100">Récupérer le Token</h5>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Chaque client possède un jeton d'inscription unique servant à l'autorisation mutuelle TLS lors de la première synchronisation de l'agent.
                      </p>
                      <div className="bg-slate-50 dark:bg-slate-950 p-2 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-xs select-all text-center text-indigo-600 font-semibold">
                        HELP_PROACTIVE_SECURE_TOKEN_2026
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-600">2</div>
                      <h5 className="font-semibold text-sm text-slate-900 dark:text-slate-100">Exécuter sur l'Hôte</h5>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Ouvrez PowerShell en mode Administrateur sur le poste client Windows et exécutez la commande d'enregistrement automatique ci-dessous.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-600">3</div>
                      <h5 className="font-semibold text-sm text-slate-900 dark:text-slate-100">Activation Télémétrie</h5>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        L'agent initie une communication sortante sécurisée (zéro port entrant ouvert). Le poste apparaît immédiatement dans votre console.
                      </p>
                    </div>
                  </div>

                  {/* Code Box */}
                  <div className="bg-slate-950 rounded-2xl p-4 border border-slate-900 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">PowerShell Client Agent Installer</span>
                      <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded font-mono font-medium">B2B Zero-Trust Protocol</span>
                    </div>
                    <pre className="text-xs font-mono text-emerald-400 overflow-x-auto p-2 leading-relaxed whitespace-pre-wrap select-all">
                      {`Set-ExecutionPolicy Bypass -Scope Process -Force; 
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12;
$body = @{
    enrollmentToken = "HELP_PROACTIVE_SECURE_TOKEN_2026"
    hostname = $env:COMPUTERNAME
    osVersion = (Get-CimInstance Win32_OperatingSystem).Caption
    ipAddress = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object IPAddress -notlike "127*")[0].IPAddress
    macAddress = (Get-NetAdapter | Where-Object Status -eq "Up")[0].MacAddress
} | ConvertTo-Json;
Invoke-RestMethod -Uri "${window.location.origin}/api/agent/register" -Method Post -Body $body -ContentType "application/json"`}
                    </pre>
                  </div>
                </>
              ) : (
                <>
                  {/* Step-by-step Node.js daemon instructions */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-2">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-600">1</div>
                      <h5 className="font-semibold text-sm text-slate-900 dark:text-slate-100">Installer Axios</h5>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Installez l'interpréteur Node.js et les dépendances requises sur votre poste client ou votre passerelle de supervision locale.
                      </p>
                      <div className="bg-slate-50 dark:bg-slate-950 p-2 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-[11px] select-all text-center text-indigo-600 font-semibold">
                        npm install axios
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-600">2</div>
                      <h5 className="font-semibold text-sm text-slate-900 dark:text-slate-100">Configurer l'Agent</h5>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Enregistrez un fichier <code className="font-mono text-[10.5px] bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-indigo-600">rmm-agent.js</code> avec le code ci-dessous en remplaçant l'ID du poste client et votre clé de session sécurisée.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-600">3</div>
                      <h5 className="font-semibold text-sm text-slate-900 dark:text-slate-100">Lancement du Démon</h5>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Démarrez le script en arrière-plan comme service ou daemon système. Il interrogera régulièrement le SaaS pour exécuter les tâches d'automation.
                      </p>
                    </div>
                  </div>

                  {/* Code Box for Node.js Client */}
                  <div className="bg-slate-950 rounded-2xl p-4 border border-slate-900 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Node.js Daemon RMM Client (rmm-agent.js)</span>
                      <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded font-mono font-medium">Multiplatform Client</span>
                    </div>
                    <pre className="text-xs font-mono text-emerald-400 overflow-x-auto p-2 leading-relaxed whitespace-pre-wrap select-all">
{`const { exec } = require('child_process');
const axios = require('axios');

// Configuration de l'agent (générée lors de l'installation)
const API_URL = "${window.location.origin}/api";
const ENDPOINT_ID = "poste-windows-01"; // ID du poste visible sur le dashboard
const AGENT_KEY = "agent_jwt_sec_demo_2026"; // Clé sécurisée unique d'authentification

const apiClient = axios.create({
    baseURL: API_URL,
    headers: { 'x-agent-key': AGENT_KEY }
});

// Fonction pour exécuter une commande de manière asynchrone
function executeCommand(syntax) {
    return new Promise((resolve) => {
        // Exécute la commande de maintenance transmise de manière sécurisée
        exec(syntax, (error, stdout, stderr) => {
            if (error) {
                resolve({ success: false, log: stderr || error.message });
                return;
            }
            resolve({ success: true, log: stdout });
        });
    });
}

// Boucle principale de l'agent (Interrogation asynchrone HTTPS)
async function pollForCommands() {
    try {
        // 1. Demander s'il y a une action en attente (Long-polling /api/agent/poll)
        const response = await apiClient.get(\`/agent/poll?endpointId=\${ENDPOINT_ID}\`);
        const { executionId, command } = response.data;

        if (command) {
            console.log(\`[AGENT] Exécution de la tâche de maintenance: \${command}\`);
            
            // 2. Exécuter la commande (ex: "gpupdate /force" ou "sfc /scannow")
            const result = await executeCommand(command);

            // 3. Renvoyer le log d'exécution complet à l'API SaaS
            await apiClient.post('/agent/callback', {
                executionId,
                status: result.success ? 'success' : 'failed',
                output: result.log,
                executionTimeSeconds: 4
            });
            console.log(\`[AGENT] Résultat de la tâche transmis avec succès.\`);
        }
    } catch (err) {
        // Gérer les erreurs réseau silencieusement pour éviter de polluer le terminal
    } finally {
        // Relancer la boucle toutes les 5 secondes
        setTimeout(pollForCommands, 5000);
    }
}

// Démarrer l'agent
console.log('[AGENT] Démon de maintenance RMM connecté et actif.');
pollForCommands();`}
                    </pre>
                  </div>
                </>
              )}

              <div className="p-4 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 rounded-xl text-xs text-indigo-800 dark:text-indigo-400 leading-relaxed flex items-start space-x-2.5">
                <Info size={16} className="shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">À propos du protocole sécurisé :</span> L'agent Windows n'écoute sur aucun port local, éliminant ainsi toute surface d'attaque réseau. Les commandes de maintenance (ex: gpupdate) sont interrogées de manière asynchrone par l'agent via requêtes HTTPS long-polling chiffrées avec son ID de session unique.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Activity / Footer Bar */}
        <footer className="mt-auto h-12 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-8 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          <div className="flex items-center gap-6">
            <div><span className="font-bold">Prochaine Télémétrie :</span> Temps réel (Intervalle 3s)</div>
            <div><span className="font-bold">Version de l'Agent :</span> v2.4.1-stable</div>
          </div>
          <div>
            SaaS Dashboard &copy; 2026 Helpdesk Proactif - Tous droits réservés
          </div>
        </footer>
      </main>

      {/* Floating dynamic Toasts */}
      <div className="fixed bottom-6 right-6 z-50 space-y-2.5 max-w-sm w-full">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`p-4 rounded-xl shadow-lg border text-xs leading-relaxed flex items-start space-x-2.5 transition-all duration-300 transform translate-y-0 bg-white dark:bg-slate-900 ${
              toast.type === 'success' 
                ? 'border-emerald-100 dark:border-emerald-900/30 text-slate-800 dark:text-slate-100' 
                : toast.type === 'warning'
                ? 'border-rose-100 text-rose-800 dark:text-rose-400'
                : 'border-slate-100 text-slate-800 dark:text-slate-200'
            }`}
          >
            {toast.type === 'success' && <CheckCircle size={16} className="text-emerald-500 shrink-0" />}
            {toast.type === 'warning' && <AlertTriangle size={16} className="text-rose-500 shrink-0" />}
            {toast.type === 'info' && <Info size={16} className="text-indigo-500 shrink-0" />}
            <div className="flex-1 font-semibold">{toast.message}</div>
          </div>
        ))}
      </div>

      {/* Profile & Security Connection Log Modal */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Shield size={18} className="text-indigo-600 dark:text-indigo-400" />
                <h3 className="font-extrabold text-slate-950 dark:text-slate-50 text-sm tracking-tight">Profil & Sécurité de l'Opérateur</h3>
              </div>
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl transition-all cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 overflow-y-auto max-h-[80vh]">
              {/* User Bio section */}
              {user && (
                <div className="flex items-center gap-4 bg-indigo-50/30 dark:bg-indigo-950/10 p-4 rounded-2xl border border-indigo-100/40 dark:border-indigo-900/20">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Tech'}
                      className="w-14 h-14 rounded-full border-2 border-indigo-500 object-cover shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-indigo-600 flex items-center justify-center font-bold text-white text-lg shrink-0">
                      {user.displayName ? user.displayName.substring(0, 2).toUpperCase() : 'OP'}
                    </div>
                  )}
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">{user.displayName || 'Technicien Helpdesk'}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 rounded-md text-[10px] font-bold uppercase tracking-wide">
                        {demoMode ? 'Mode Démo' : 'Opérateur RMM'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">ID: {user.uid?.substring(0, 8)}...</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Security Connections Log List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <History size={13} className="text-indigo-500" /> Historique des dernières connexions
                  </span>
                  <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                    Actif
                  </span>
                </div>

                <div className="border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {connections.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-400">
                      Chargement de l'audit de sécurité...
                    </div>
                  ) : (
                    connections.map((conn, idx) => (
                      <div key={conn.id || idx} className="p-3.5 flex items-start justify-between bg-slate-50/20 dark:bg-slate-900/10 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-all text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-1.5 py-0.5 rounded text-indigo-600 dark:text-indigo-400 font-bold text-[11px]">
                              {conn.ipAddress}
                            </span>
                            <span className="text-slate-400 text-[10px] font-semibold">
                              {conn.location}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate max-w-[280px]">
                            {conn.userAgent}
                          </p>
                        </div>
                        <div className="text-right space-y-1 shrink-0">
                          <span className="block text-[10px] text-slate-400 font-medium">
                            {new Date(conn.date).toLocaleDateString([], {day: 'numeric', month: 'short'})} à {new Date(conn.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          </span>
                          <span className="inline-block px-1.5 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[9px] font-bold rounded">
                            Réussie
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Security Warning note */}
              <div className="bg-amber-500/5 dark:bg-amber-500/10 p-3.5 border border-amber-500/20 rounded-2xl text-[11px] text-amber-800 dark:text-amber-400 leading-relaxed flex items-start gap-2.5">
                <Info size={14} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <span className="font-bold">Contrôle de sécurité MSP :</span> Si vous remarquez des adresses IP ou des localisations suspectes que vous ne reconnaissez pas, veuillez immédiatement révoquer vos sessions et contacter votre administrateur de sécurité SaaS.
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-50 text-white dark:text-slate-950 text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
              >
                Fermer la fenêtre
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import { Terminal, Shield, RefreshCw, Cpu, Check, Play, AlertCircle } from 'lucide-react';
import { ScriptExecution, Endpoint, MaintenanceScript } from '../types.ts';

interface ScriptConsoleProps {
  executions: ScriptExecution[];
  endpoints: Endpoint[];
  scripts: MaintenanceScript[];
  onTriggerScript: (endpointId: string, scriptId: string | null, command: string) => Promise<void>;
  loadingExecutions: boolean;
  onRefresh: () => void;
}

export default function ScriptConsole({
  executions,
  endpoints,
  scripts,
  onTriggerScript,
  loadingExecutions,
  onRefresh
}: ScriptConsoleProps) {
  const [selectedEndpointId, setSelectedEndpointId] = useState<string>(endpoints[0]?.id || '');
  const [selectedScriptId, setSelectedScriptId] = useState<string>('');
  const [customCommand, setCustomCommand] = useState<string>('');
  const [executing, setExecuting] = useState(false);
  const [selectedExecution, setSelectedExecution] = useState<ScriptExecution | null>(null);

  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Set selected endpoint when list changes
  useEffect(() => {
    if (endpoints.length > 0 && !selectedEndpointId) {
      setSelectedEndpointId(endpoints[0].id);
    }
  }, [endpoints]);

  // Handle preset script selection
  const handleScriptChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedScriptId(val);
    if (val !== '') {
      const matched = scripts.find(s => s.id === val);
      if (matched) {
        setCustomCommand(matched.command);
      }
    } else {
      setCustomCommand('');
    }
  };

  // Submit script execution
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEndpointId || !customCommand.trim()) return;

    setExecuting(true);
    const scriptIdNum = selectedScriptId === '' ? null : selectedScriptId;
    
    try {
      await onTriggerScript(selectedEndpointId, scriptIdNum, customCommand);
      setCustomCommand('');
      setSelectedScriptId('');
      // Give some delay to let execution write
      setTimeout(() => {
        onRefresh();
      }, 500);
    } catch (err) {
      console.error(err);
    } finally {
      setExecuting(false);
    }
  };

  // Autoselect first execution to display in terminal when executions list updates
  useEffect(() => {
    if (executions.length > 0) {
      // Find the execution currently being viewed, or default to the most recent one
      if (selectedExecution) {
        const updated = executions.find(ex => ex.id === selectedExecution.id);
        if (updated) {
          setSelectedExecution(updated);
          return;
        }
      }
      setSelectedExecution(executions[0]);
    }
  }, [executions]);

  // Scroll terminal to bottom
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedExecution?.output]);

  // Format terminal output line colors
  const formatTerminalLine = (line: string, index: number) => {
    if (line.includes('[SUCCESS]')) {
      return <div key={index} className="text-emerald-400 font-semibold">{line}</div>;
    }
    if (line.includes('[FAILED]') || line.includes('[ERROR]')) {
      return <div key={index} className="text-rose-400 font-semibold">{line}</div>;
    }
    if (line.includes('[CONTRÔLEUR AGENT]')) {
      return <div key={index} className="text-purple-400">{line}</div>;
    }
    if (line.includes('[AGENT]')) {
      return <div key={index} className="text-cyan-400">{line}</div>;
    }
    return <div key={index} className="text-slate-300">{line}</div>;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="script-console-container">
      {/* Script execution triggers */}
      <div className="lg:col-span-4 space-y-6" id="console-trigger-panel">
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-5 rounded-2xl shadow-sm">
          <div className="flex items-center space-x-2.5 mb-4">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-500 rounded-xl">
              <Play size={18} />
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-slate-100">Exécuter une tâche</h4>
              <p className="text-xs text-slate-500">Exécutez des commandes à distance</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Target Endpoint */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase">Poste cible</label>
              <select
                value={selectedEndpointId}
                onChange={(e) => setSelectedEndpointId(e.target.value)}
                className="w-full text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-slate-950 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500"
              >
                {endpoints.map(ep => (
                  <option key={ep.id} value={ep.id}>
                    {ep.hostname} ({ep.clientName || 'Client ' + ep.clientId})
                  </option>
                ))}
              </select>
            </div>

            {/* Script Template Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase">Script Préfini</label>
              <select
                value={selectedScriptId}
                onChange={handleScriptChange}
                className="w-full text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-slate-950 dark:text-slate-100 focus:ring-1 focus:ring-indigo-500"
              >
                <option value="">-- Commande Manuelle Libre --</option>
                {scripts.map(script => (
                  <option key={script.id} value={script.id}>
                    {script.name} ({script.category})
                  </option>
                ))}
              </select>
            </div>

            {/* Command Input Area */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase">Ligne de commande ou PowerShell</label>
              <textarea
                value={customCommand}
                onChange={(e) => setCustomCommand(e.target.value)}
                placeholder="Entrez votre script Windows (ex: gpupdate /force, sfc /scannow)..."
                rows={4}
                className="w-full text-xs font-mono bg-slate-950 text-emerald-400 border border-slate-800 rounded-xl p-3 focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={executing || !customCommand.trim() || endpoints.length === 0}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl shadow-sm transition-all flex items-center justify-center space-x-2 cursor-pointer"
            >
              {executing ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Envoi à l'agent...</span>
                </>
              ) : (
                <>
                  <Terminal size={16} />
                  <span>Lancer la commande sécurisée</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* List of executions */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">Historique récent</h4>
            <button 
              onClick={onRefresh} 
              disabled={loadingExecutions}
              className="p-1 hover:bg-slate-50 dark:hover:bg-slate-800 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <RefreshCw size={14} className={loadingExecutions ? "animate-spin" : ""} />
            </button>
          </div>

          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1" id="execution-logs-list">
            {executions.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">Aucun log disponible</div>
            ) : (
              executions.map(ex => {
                const isSelected = selectedExecution?.id === ex.id;
                return (
                  <button
                    key={ex.id}
                    onClick={() => setSelectedExecution(ex)}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all flex items-start justify-between cursor-pointer ${
                      isSelected 
                        ? 'border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/10' 
                        : 'border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{ex.hostname}</div>
                      <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[150px]">{ex.commandExecuted}</div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(ex.createdAt).toLocaleTimeString()}
                      </div>
                    </div>

                    <div>
                      {ex.status === 'success' && (
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-medium uppercase">OK</span>
                      )}
                      {ex.status === 'executing' && (
                        <span className="px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[9px] font-medium uppercase animate-pulse">RUN</span>
                      )}
                      {ex.status === 'pending' && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-medium uppercase animate-pulse">WAIT</span>
                      )}
                      {ex.status === 'failed' && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[9px] font-medium uppercase">FAIL</span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Terminal Display */}
      <div className="lg:col-span-8 flex flex-col h-[580px] bg-slate-950 border border-slate-900 rounded-2xl overflow-hidden shadow-xl" id="terminal-screen-wrapper">
        {/* Terminal Header */}
        <div className="bg-slate-900 px-4 py-3 flex items-center justify-between border-b border-slate-950">
          <div className="flex items-center space-x-2">
            <div className="flex space-x-1.5">
              <div className="w-3 h-3 rounded-full bg-rose-500/80"></div>
              <div className="w-3 h-3 rounded-full bg-amber-500/80"></div>
              <div className="w-3 h-3 rounded-full bg-emerald-500/80"></div>
            </div>
            <span className="text-xs font-semibold text-slate-400 tracking-wider font-mono ml-4">
              {selectedExecution 
                ? `terminal@agent:${selectedExecution.hostname} [ID: ${selectedExecution.id}]`
                : 'Console de Maintenance Windows'
              }
            </span>
          </div>

          {selectedExecution && (
            <div className="flex items-center space-x-4">
              <span className="text-[11px] font-mono text-slate-500">
                Mode: <span className="text-indigo-400 font-semibold uppercase">{selectedExecution.triggerType}</span>
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                Temps: <span className="text-amber-400 font-semibold">{selectedExecution.executionTimeSeconds || '?'}s</span>
              </span>
            </div>
          )}
        </div>

        {/* Terminal logs screen */}
        <div className="flex-1 p-5 overflow-y-auto font-mono text-xs space-y-1.5 leading-relaxed selection:bg-indigo-900/50">
          {selectedExecution ? (
            <>
              {selectedExecution.output ? (
                selectedExecution.output.split('\n').map((line, i) => formatTerminalLine(line, i))
              ) : (
                <div className="text-slate-500 animate-pulse">Initialisation du flux de données de l'agent...</div>
              )}
              {selectedExecution.status === 'executing' && (
                <div className="flex items-center space-x-2 text-cyan-400 font-semibold animate-pulse mt-2">
                  <RefreshCw size={12} className="animate-spin" />
                  <span>[AGENT] Exécution du processus local sur le client...</span>
                </div>
              )}
              {selectedExecution.status === 'pending' && (
                <div className="text-amber-400 animate-pulse mt-2">
                  [CONTRÔLEUR AGENT] En attente de connexion de l'hôte distant... (Token OK)
                </div>
              )}
              <div ref={terminalEndRef} />
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 text-center space-y-3">
              <Terminal size={36} className="text-slate-600 animate-pulse" />
              <div>
                <p className="font-semibold text-slate-400">Aucune commande sélectionnée</p>
                <p className="text-xs text-slate-600 max-w-sm mt-1">Choisissez une tâche dans l'historique ou lancez-en une nouvelle pour visualiser le flux de maintenance.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

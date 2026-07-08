export interface Client {
  id: string;
  name: string;
  subscriptionPlan: string | null;
  createdAt: string;
}

export interface Endpoint {
  id: string;
  organizationId: string;
  clientId: string;
  hostname: string;
  osVersion: string;
  ipAddress: string;
  macAddress: string | null;
  status: 'online' | 'offline' | 'warning' | 'critical';
  cpuUsage: number;
  ramUsage: number;
  diskUsage: number;
  lastSeen: string;
  createdAt: string;
  clientName?: string;
}

export interface Ticket {
  id: string;
  organizationId: string;
  clientId: string;
  endpointId: string | null;
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved';
  priority: 'low' | 'medium' | 'high' | 'critical';
  category: 'system' | 'network' | 'security' | 'software' | 'hardware';
  createdAt: string;
  updatedAt: string;
  clientName?: string;
  hostname?: string;
}

export interface MaintenanceScript {
  id: string;
  name: string;
  description: string;
  command: string;
  category: 'general' | 'network' | 'system' | 'cleanup';
  averageDurationSeconds: number;
  createdAt: string;
}

export interface ScriptExecution {
  id: string;
  endpointId: string;
  scriptId: string | null;
  commandExecuted: string;
  status: 'pending' | 'executing' | 'success' | 'failed';
  triggerType: 'manual' | 'proactive';
  output: string | null;
  executionTimeSeconds: number;
  createdAt: string;
  hostname?: string;
  clientName?: string;
}

export interface DashboardStats {
  totalEndpoints: number;
  onlineEndpoints: number;
  warningEndpoints: number;
  criticalEndpoints: number;
  openTickets: number;
  inProgressTickets: number;
  resolvedTickets: number;
  proactiveRuns: number;
  totalAutomations: number;
  totalHoursSaved: number;
  healthScore: number;
}

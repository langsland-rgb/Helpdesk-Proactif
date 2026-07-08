import { jsPDF } from 'jspdf';
import { Endpoint, Ticket, ScriptExecution, DashboardStats } from '../types.ts';

export interface PDFReportData {
  clientName: string;
  stats: DashboardStats;
  endpoints: Endpoint[];
  tickets: Ticket[];
  executions: ScriptExecution[];
}

class PDFBuilder {
  doc: jsPDF;
  y: number;
  pageNumber: number;
  margin: number;
  pageHeight: number;
  pageWidth: number;

  constructor() {
    this.doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    this.y = 20;
    this.pageNumber = 1;
    this.margin = 15;
    this.pageHeight = 297;
    this.pageWidth = 210;
  }

  checkPageBreak(neededHeight: number) {
    if (this.y + neededHeight > this.pageHeight - 20) {
      this.addNewPage();
    }
  }

  addNewPage() {
    this.drawFooter();
    this.doc.addPage();
    this.pageNumber++;
    this.y = 20;
    this.drawHeaderBg();
  }

  drawHeaderBg() {
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(8);
    this.doc.setTextColor(148, 163, 184); // slate-400
    this.doc.text("Rapport Mensuel de Maintenance - Plateforme Proactive RMM", this.margin, 10);
    this.doc.text(`Page ${this.pageNumber}`, this.pageWidth - this.margin - 10, 10);
    this.doc.setDrawColor(241, 245, 249);
    this.doc.line(this.margin, 12, this.pageWidth - this.margin, 12);
  }

  drawFooter() {
    this.doc.setFont("helvetica", "italic");
    this.doc.setFontSize(8);
    this.doc.setTextColor(148, 163, 184); // slate-400
    this.doc.text("Document confidentiel - Destiné uniquement au client. Généré par HelpDesk Proactive Agent.", this.margin, this.pageHeight - 10);
  }

  drawCoverHeader(clientName: string) {
    // Large banner background
    this.doc.setFillColor(30, 41, 59); // slate-800
    this.doc.rect(this.margin, this.y, this.pageWidth - 2 * this.margin, 35, "F");

    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(14);
    this.doc.setTextColor(255, 255, 255);
    this.doc.text("RAPPORT MENSUEL DE SURVEILLANCE & MAINTENANCE", this.margin + 8, this.y + 12);

    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(10);
    this.doc.setTextColor(191, 219, 254); // blue-200
    this.doc.text(`Client : ${clientName}`, this.margin + 8, this.y + 20);
    this.doc.text(`Généré le : ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}`, this.margin + 8, this.y + 26);

    // Mini logo right aligned
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(12);
    this.doc.setTextColor(129, 140, 248); // indigo-400
    this.doc.text("PROACTIVE", this.pageWidth - this.margin - 38, this.y + 12);
    this.doc.setFontSize(8);
    this.doc.setTextColor(255, 255, 255);
    this.doc.text("RMM PLATFORM", this.pageWidth - this.margin - 38, this.y + 17);

    this.y += 44;
  }

  drawKPIs(
    healthScore: number, 
    totalHoursSaved: number, 
    totalAutomations: number, 
    proactiveRuns: number, 
    openTickets: number, 
    inProgressTickets: number, 
    resolvedTickets: number
  ) {
    this.checkPageBreak(65);

    // Grid section title
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(11);
    this.doc.setTextColor(15, 23, 42); // slate-900
    this.doc.text("INDICATEURS CLÉS DE PERFORMANCE (KPI)", this.margin, this.y);
    this.y += 6;

    const cardW = 86;
    const cardH = 22;
    const gap = 8;

    // Card 1: Santé Globale
    this.drawCard(this.margin, this.y, cardW, cardH, "SANTÉ GLOBALE DU PARC", `${healthScore}%`, "Taux de disponibilité & santé globale");
    // Card 2: Temps Économisé
    this.drawCard(this.margin + cardW + gap, this.y, cardW, cardH, "TEMPS TECHNIQUE ÉCONOMISÉ", `${totalHoursSaved}h`, `ROI estimé : ${Math.round(totalHoursSaved * 75)} € de valeur RMM`);
    
    this.y += cardH + gap;

    // Card 3: Automatisations
    this.drawCard(this.margin, this.y, cardW, cardH, "AUTOMATISATIONS EXÉCUTÉES", `${totalAutomations}`, `Dont ${proactiveRuns} résolutions proactives`);
    // Card 4: Tickets / Incidents
    this.drawCard(this.margin + cardW + gap, this.y, cardW, cardH, "TICKETS D'ASSISTANCE", `Actifs: ${openTickets + inProgressTickets}  |  Résolus: ${resolvedTickets}`, "Suivi des incidents utilisateurs");

    this.y += cardH + 12;
  }

  drawCard(x: number, y: number, w: number, h: number, title: string, val: string, desc: string) {
    this.doc.setFillColor(248, 250, 252); // slate-50
    this.doc.setDrawColor(226, 232, 240); // slate-200
    this.doc.setLineWidth(0.3);
    this.doc.rect(x, y, w, h, "FD");

    // Title
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(7.5);
    this.doc.setTextColor(100, 116, 139); // slate-500
    this.doc.text(title, x + 5, y + 5);

    // Value
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(12);
    this.doc.setTextColor(79, 70, 229); // indigo-600
    this.doc.text(val, x + 5, y + 12);

    // Description
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(7.5);
    this.doc.setTextColor(148, 163, 184); // slate-400
    this.doc.text(desc, x + 5, y + 18);
  }

  drawTable(title: string, headers: string[], widths: number[], rows: string[][]) {
    this.checkPageBreak(25);

    // Section title
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(11);
    this.doc.setTextColor(15, 23, 42); // slate-900
    this.doc.text(title, this.margin, this.y);
    this.y += 6;

    // Header Background
    this.doc.setFillColor(30, 41, 59); // slate-800
    this.doc.rect(this.margin, this.y, this.pageWidth - 2 * this.margin, 7, "F");

    // Header Text
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(7.5);
    this.doc.setTextColor(255, 255, 255);
    
    let currentX = this.margin;
    for (let i = 0; i < headers.length; i++) {
      this.doc.text(headers[i], currentX + 3, this.y + 4.8);
      currentX += widths[i];
    }
    this.y += 7;

    // Table rows
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(7.5);
    
    if (rows.length === 0) {
      this.doc.setFillColor(255, 255, 255);
      this.doc.rect(this.margin, this.y, this.pageWidth - 2 * this.margin, 8, "F");
      this.doc.setTextColor(148, 163, 184);
      this.doc.text("Aucune donnée disponible pour cette section.", this.margin + 5, this.y + 5.5);
      this.y += 8;
    } else {
      for (let r = 0; r < rows.length; r++) {
        this.checkPageBreak(10);
        
        const row = rows[r];
        if (r % 2 === 0) {
          this.doc.setFillColor(248, 250, 252); // slate-50
        } else {
          this.doc.setFillColor(255, 255, 255);
        }
        this.doc.rect(this.margin, this.y, this.pageWidth - 2 * this.margin, 7, "F");
        
        this.doc.setDrawColor(241, 245, 249);
        this.doc.setLineWidth(0.2);
        this.doc.line(this.margin, this.y + 7, this.pageWidth - this.margin, this.y + 7);

        currentX = this.margin;
        for (let c = 0; c < row.length; c++) {
          const text = row[c] || '';
          const maxChars = Math.floor(widths[c] * 1.5);
          let displayText = text;
          if (text.length > maxChars && maxChars > 5) {
            displayText = text.slice(0, maxChars - 3) + '...';
          }

          // Dynamic colors based on cells
          if (displayText === 'ONLINE' || displayText === 'Succès' || displayText === 'online') {
            this.doc.setTextColor(16, 185, 129); // emerald-500
            this.doc.setFont("helvetica", "bold");
          } else if (displayText === 'CRITICAL' || displayText === 'Échec' || displayText === 'critical' || displayText === 'HIGH') {
            this.doc.setTextColor(239, 68, 68); // rose-500
            this.doc.setFont("helvetica", "bold");
          } else if (displayText === 'WARNING' || displayText === 'warning' || displayText === 'in_progress' || displayText === 'MEDIUM') {
            this.doc.setTextColor(245, 158, 11); // amber-500
            this.doc.setFont("helvetica", "bold");
          } else if (displayText === 'offline' || displayText === 'resolved') {
            this.doc.setTextColor(100, 116, 139); // slate-500
            this.doc.setFont("helvetica", "normal");
          } else {
            this.doc.setTextColor(51, 65, 85); // slate-700
            this.doc.setFont("helvetica", "normal");
          }

          this.doc.text(displayText, currentX + 3, this.y + 4.8);
          currentX += widths[c];
        }
        this.y += 7;
      }
    }

    this.y += 8;
  }

  save(fileName: string) {
    this.drawFooter();
    this.doc.save(fileName);
  }
}

export function generatePDFReport(data: PDFReportData) {
  const builder = new PDFBuilder();
  
  // 1. Cover Banner
  builder.drawCoverHeader(data.clientName);

  // 2. KPI Cards
  builder.drawKPIs(
    data.stats.healthScore,
    data.stats.totalHoursSaved,
    data.stats.totalAutomations,
    data.stats.proactiveRuns,
    data.stats.openTickets,
    data.stats.inProgressTickets,
    data.stats.resolvedTickets
  );

  // 3. Endpoints Table
  const endpointHeaders = ["Poste de travail", "Client", "Système d'exploitation", "Adresse IP", "CPU", "RAM", "Disque", "Statut"];
  const endpointWidths = [35, 25, 30, 25, 15, 15, 15, 20];
  const endpointRows = data.endpoints.map(ep => [
    ep.hostname,
    ep.clientName || 'Inconnu',
    ep.osVersion,
    ep.ipAddress,
    `${ep.cpuUsage}%`,
    `${ep.ramUsage}%`,
    `${ep.diskUsage}%`,
    ep.status.toUpperCase()
  ]);
  builder.drawTable("FLOTTE DE TERMINAUX ET ÉTAT DE TÉLÉMÉTRIE", endpointHeaders, endpointWidths, endpointRows);

  // 4. Tickets Table
  const ticketHeaders = ["Sujet de l'incident", "Poste", "Priorité", "Catégorie", "Statut", "Mise à jour"];
  const ticketWidths = [55, 30, 20, 25, 22, 28];
  const ticketRows = data.tickets.map(t => [
    t.title,
    t.hostname || 'N/A',
    t.priority.toUpperCase(),
    t.category.toUpperCase(),
    t.status.toUpperCase(),
    new Date(t.updatedAt).toLocaleDateString('fr-FR')
  ]);
  builder.drawTable("CENTRE D'INCIDENTS ET TICKETS D'ASSISTANCE", ticketHeaders, ticketWidths, ticketRows);

  // 5. Executions Table
  const executionHeaders = ["Poste ciblé", "Script / Commande exécutée", "Déclencheur", "Statut de l'action", "Durée", "Date d'exécution"];
  const executionWidths = [35, 55, 25, 25, 15, 25];
  const executionRows = data.executions.map(ex => [
    ex.hostname || 'N/A',
    ex.commandExecuted,
    ex.triggerType === 'proactive' ? 'Proactif' : 'Manuel',
    ex.status === 'success' ? 'Succès' : ex.status === 'failed' ? 'Échec' : ex.status,
    `${ex.executionTimeSeconds}s`,
    new Date(ex.createdAt).toLocaleDateString('fr-FR')
  ]);
  builder.drawTable("LOGS D'AUTOMATISATIONS ET DE MAINTENANCE RMM", executionHeaders, executionWidths, executionRows);

  // Save the report
  const cleanClientName = data.clientName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  const dateStr = new Date().toISOString().slice(0, 10);
  builder.save(`Rapport_Mensuel_${cleanClientName}_${dateStr}.pdf`);
}

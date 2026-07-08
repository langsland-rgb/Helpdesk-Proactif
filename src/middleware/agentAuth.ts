import { Request, Response, NextFunction } from 'express';
import { db } from '../db/index.ts';
import { endpoints } from '../db/schema.ts';
import { eq } from 'drizzle-orm';

export interface AgentRequest extends Request {
  endpoint?: typeof endpoints.$inferSelect;
}

/**
 * Middleware de sécurité pour authentifier l'Agent de Maintenance RMM
 * Supporte le format Jeton Bearer (Authorization), Header x-agent-key ou Query Params.
 */
export const authenticateAgent = async (
  req: AgentRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    // 1. Récupération du jeton depuis les différents canaux (Header, Query, etc.)
    let token = '';
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split('Bearer ')[1];
    } else if (req.headers['x-agent-key']) {
      token = req.headers['x-agent-key'] as string;
    } else if (req.query.agentKey) {
      token = req.query.agentKey as string;
    }

    // Gestion du token de démonstration pour le démon local et l'interface interactive
    if (token === 'agent_jwt_sec_demo_2026') {
      const allEndpoints = await db.select().from(endpoints).limit(1);
      if (allEndpoints.length > 0) {
        req.endpoint = allEndpoints[0];
        // Mettre à jour lastSeen et l'état en ligne
        await db.update(endpoints)
          .set({ lastSeen: new Date(), isOnline: true })
          .where(eq(endpoints.id, allEndpoints[0].id));
        return next();
      }
    }

    if (!token) {
      return res.status(401).json({ error: "Jeton d'authentification manquant." });
    }

    // 2. Extraction de l'ID du poste depuis le format du token (agent_jwt_sec_{endpointId}_{timestamp})
    let endpointId = '';
    if (token.startsWith('agent_jwt_sec_')) {
      const parts = token.split('_');
      if (parts.length >= 4) {
        endpointId = parts[3];
      }
    } else {
      // Si le jeton est directement l'UUID de l'endpoint
      endpointId = token;
    }

    if (!endpointId) {
      return res.status(403).json({ error: "Jeton d'authentification de l'agent invalide ou corrompu." });
    }

    // 3. Validation de l'existence de l'endpoint dans PostgreSQL via Drizzle ORM
    const result = await db.select().from(endpoints).where(eq(endpoints.id, endpointId)).limit(1);

    if (result.length === 0) {
      return res.status(403).json({ error: "Agent non reconnu ou jeton invalide." });
    }

    const endpoint = result[0];

    // 4. Attachement des informations de l'agent à la requête Express
    req.endpoint = endpoint;

    // 5. Mise à jour de télémétrie de base : lastSeen et isOnline à true
    await db.update(endpoints)
      .set({ lastSeen: new Date(), isOnline: true })
      .where(eq(endpoints.id, endpoint.id));

    next();
  } catch (error) {
    console.error("Erreur dans le middleware authenticateAgent:", error);
    res.status(500).json({ error: "Erreur interne de l'agent gateway." });
  }
};

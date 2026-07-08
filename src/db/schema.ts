import { relations } from 'drizzle-orm';
import { integer, pgTable, text, timestamp, uuid, boolean, jsonb } from 'drizzle-orm/pg-core';

// 1. Organizations (Tenants)
export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  subscriptionPlan: text('subscription_plan').default('basic'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

// 2. Users (Technicians & Clients)
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('tech'), // 'superadmin' | 'tech' | 'client'
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  
  // Extra fields for Firebase Auth integration & profile UI
  uid: text('uid').unique(), // Firebase Auth UID
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
});

// 3. Endpoints (Remote remote agents)
export const endpoints = pgTable('endpoints', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }),
  hostname: text('hostname').notNull(),
  macAddress: text('mac_address'),
  osVersion: text('os_version'),
  isOnline: boolean('is_online').default(false),
  lastSeen: timestamp('last_seen', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),

  // Extra fields to support real-time metrics & proactive healing dashboard
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  status: text('status').notNull().default('online'), // 'online' | 'offline' | 'warning' | 'critical'
  cpuUsage: integer('cpu_usage').notNull().default(0),
  ramUsage: integer('ram_usage').notNull().default(0),
  diskUsage: integer('disk_usage').notNull().default(0),
});

// 4. Tickets (Incident Management)
export const tickets = pgTable('tickets', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }),
  creatorId: uuid('creator_id').references(() => users.id),
  endpointId: uuid('endpoint_id').references(() => endpoints.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description'),
  status: text('status').default('open'), // 'open', 'in_progress', 'resolved'
  priority: text('priority').default('medium'), // 'low', 'medium', 'high', 'critical'
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),

  // Extra fields for categorizing in UI
  category: text('category').notNull().default('system'), // 'system' | 'network' | 'security' | 'software' | 'hardware'
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

// 5. Commands (Maintenance Scripts Catalogue)
export const commands = pgTable('commands', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  syntax: text('syntax').notNull(),
  description: text('description'),
  isDangerous: boolean('is_dangerous').default(false),

  // Extra fields for UI script management
  category: text('category').notNull().default('general'), // 'general' | 'network' | 'system' | 'cleanup'
  averageDurationSeconds: integer('average_duration_seconds').notNull().default(10),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

// 6. Executions Queue (Execution history and agent callbacks)
export const executionsQueue = pgTable('executions_queue', {
  id: uuid('id').primaryKey().defaultRandom(),
  endpointId: uuid('endpoint_id').references(() => endpoints.id, { onDelete: 'cascade' }),
  ticketId: uuid('ticket_id').references(() => tickets.id, { onDelete: 'cascade' }),
  commandId: uuid('command_id').references(() => commands.id),
  launchedBy: uuid('launched_by').references(() => users.id),
  status: text('status').default('pending'), // 'pending', 'processing', 'success', 'failed'
  outputLog: jsonb('output_log'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),

  // Extra fields for simulation feedback and logs
  commandExecuted: text('command_executed').notNull(),
  triggerType: text('trigger_type').notNull().default('manual'), // 'manual' | 'proactive'
  output: text('output'),
  executionTimeSeconds: integer('execution_time_seconds').notNull().default(0),
});

// Relations definitions
export const organizationsRelations = relations(organizations, ({ many }) => ({
  users: many(users),
  endpoints: many(endpoints),
  tickets: many(tickets),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [users.organizationId],
    references: [organizations.id],
  }),
  executions: many(executionsQueue),
}));

export const endpointsRelations = relations(endpoints, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [endpoints.organizationId],
    references: [organizations.id],
  }),
  tickets: many(tickets),
  executions: many(executionsQueue),
}));

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [tickets.organizationId],
    references: [organizations.id],
  }),
  creator: one(users, {
    fields: [tickets.creatorId],
    references: [users.id],
  }),
  endpoint: one(endpoints, {
    fields: [tickets.endpointId],
    references: [endpoints.id],
  }),
  executions: many(executionsQueue),
}));

export const commandsRelations = relations(commands, ({ many }) => ({
  executions: many(executionsQueue),
}));

export const executionsQueueRelations = relations(executionsQueue, ({ one }) => ({
  endpoint: one(endpoints, {
    fields: [executionsQueue.endpointId],
    references: [endpoints.id],
  }),
  ticket: one(tickets, {
    fields: [executionsQueue.ticketId],
    references: [tickets.id],
  }),
  command: one(commands, {
    fields: [executionsQueue.commandId],
    references: [commands.id],
  }),
  launcher: one(users, {
    fields: [executionsQueue.launchedBy],
    references: [users.id],
  }),
}));

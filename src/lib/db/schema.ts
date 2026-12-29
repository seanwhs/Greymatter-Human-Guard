/**
 * GREYMATTER HUMANGUARD AI — Database schema (Drizzle ORM / Neon PostgreSQL)
 *
 * Design notes:
 * - UUID primary keys (generated in PostgreSQL via gen_random_uuid()).
 * - Clerk is the identity provider: `users.clerkUserId` is the external identity link.
 *   No credentials are ever stored in this database.
 * - Organization isolation: every organization-scoped table carries `organizationId`
 *   so queries can filter server-side. Ownership (`userId`) is enforced in addition
 *   to organization membership.
 * - Timestamps: `createdAt` / `updatedAt` with timezone, defaulted in the database.
 * - Deletion behaviour: content tables cascade with their parent rows where the
 *   child has no meaning on its own (sessions, progress); audit logs restrict.
 */
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ users */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    clerkUserId: varchar("clerk_user_id", { length: 255 }).notNull(),
    email: varchar("email", { length: 320 }),
    displayName: varchar("display_name", { length: 160 }),
    avatarUrl: text("avatar_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_clerk_user_id_uq").on(t.clerkUserId)],
);

/* ----------------------------------------------------------- organizations */

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    clerkOrganizationId: varchar("clerk_organization_id", { length: 255 }).notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    slug: varchar("slug", { length: 120 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("organizations_clerk_org_id_uq").on(t.clerkOrganizationId),
    uniqueIndex("organizations_slug_uq").on(t.slug),
  ],
);

export const organizationMembers = pgTable(
  "organization_members",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** org:admin | org:manager | org:member — mirror of the Clerk role. */
    role: varchar("role", { length: 40 }).notNull().default("org:member"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("organization_members_org_user_uq").on(t.organizationId, t.userId),
    index("organization_members_user_idx").on(t.userId),
  ],
);

export const departments = pgTable(
  "departments",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 160 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("departments_org_idx").on(t.organizationId)],
);

/* --------------------------------------------------------------- scenarios */

export const scenarios = pgTable(
  "scenarios",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    slug: varchar("slug", { length: 120 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description").notNull(),
    /** e.g. medical | aviation | finance | legal | operations */
    category: varchar("category", { length: 60 }).notNull(),
    /** beginner | intermediate | advanced */
    difficulty: varchar("difficulty", { length: 20 }).notNull(),
    /** JSON: narrative, aiRecommendation, aiConfidence, evidence, distractors */
    scenarioContent: jsonb("scenario_content").notNull(),
    /** canonical "best next action" used for scoring (see src/content scoring docs) */
    correctDecision: varchar("correct_decision", { length: 40 }).notNull(),
    explanation: text("explanation").notNull(),
    isPublished: boolean("is_published").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("scenarios_slug_uq").on(t.slug), index("scenarios_category_idx").on(t.category)],
);

/* ------------------------------------------------------------- assessments */

export const assessments = pgTable(
  "assessments",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    /** matches a question bank id in src/content/assessments */
    assessmentType: varchar("assessment_type", { length: 80 }).notNull(),
    score: integer("score").notNull(),
    totalQuestions: integer("total_questions").notNull(),
    /** JSON: array of { questionId, selected, correct } */
    answers: jsonb("answers").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("assessments_user_idx").on(t.userId),
    index("assessments_org_idx").on(t.organizationId),
    index("assessments_type_idx").on(t.assessmentType),
  ],
);

/* ----------------------------------------------------------- user_progress */

export const userProgress = pgTable(
  "user_progress",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** learning module id from src/content/modules */
    moduleId: varchar("module_id", { length: 80 }).notNull(),
    /** not_started | in_progress | completed */
    completionStatus: varchar("completion_status", { length: 20 }).notNull().default("in_progress"),
    progressPercentage: integer("progress_percentage").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("user_progress_user_module_uq").on(t.userId, t.moduleId)],
);

/* ----------------------------------------------------------- decision_logs */

export const decisionLogs = pgTable(
  "decision_logs",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    decisionTitle: varchar("decision_title", { length: 200 }).notNull(),
    decisionDescription: text("decision_description").notNull(),
    decisionCategory: varchar("decision_category", { length: 60 }).notNull(),
    decisionImpact: varchar("decision_impact", { length: 20 }).notNull(),
    aiSystemName: varchar("ai_system_name", { length: 160 }),
    decisionDate: timestamp("decision_date", { withTimezone: true }).notNull(),
    aiRecommendation: text("ai_recommendation").notNull(),
    aiExplanation: text("ai_explanation"),
    aiConfidence: integer("ai_confidence"),
    supportingEvidence: text("supporting_evidence"),
    sources: text("sources"),
    /** seven-step verification checklist, JSON of booleans + notes */
    verificationChecklist: jsonb("verification_checklist").notNull(),
    /** accepted | rejected | modified | escalated */
    humanDecision: varchar("human_decision", { length: 20 }).notNull(),
    humanReasoning: text("human_reasoning"),
    /** verified | partially_verified | unverified — derived server-side from checklist */
    verificationStatus: varchar("verification_status", { length: 30 }).notNull(),
    riskLevel: varchar("risk_level", { length: 20 }).notNull().default("low"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("decision_logs_user_idx").on(t.userId),
    index("decision_logs_org_idx").on(t.organizationId),
    index("decision_logs_created_idx").on(t.createdAt),
    index("decision_logs_category_idx").on(t.decisionCategory),
  ],
);

/* -------------------------------------------------------- training_sessions */

export const trainingSessions = pgTable(
  "training_sessions",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scenarioId: uuid("scenario_id")
      .notNull()
      .references(() => scenarios.id, { onDelete: "restrict" }),
    /** JSON: chosen action, confidence before/after, timeSpentMs */
    answers: jsonb("answers").notNull(),
    score: integer("score").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("training_sessions_user_idx").on(t.userId),
    index("training_sessions_scenario_idx").on(t.scenarioId),
  ],
);

/* ----------------------------------------------------------- risk_indicators */

export const riskIndicators = pgTable(
  "risk_indicators",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    indicatorType: varchar("indicator_type", { length: 80 }).notNull(),
    /** low | moderate | elevated | high | insufficient_data */
    severity: varchar("severity", { length: 30 }).notNull(),
    description: text("description").notNull(),
    /** JSON: supporting observations, sample size, window, formula reference */
    supportingData: jsonb("supporting_data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("risk_indicators_user_idx").on(t.userId),
    index("risk_indicators_org_idx").on(t.organizationId),
  ],
);

/* --------------------------------------------------------------- audit_logs */

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    action: varchar("action", { length: 80 }).notNull(),
    resourceType: varchar("resource_type", { length: 60 }).notNull(),
    resourceId: uuid("resource_id"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_user_idx").on(t.userId),
    index("audit_logs_created_idx").on(t.createdAt),
  ],
);

/* -------------------------------------------------------------- invitations */

export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 320 }).notNull(),
    role: varchar("role", { length: 40 }).notNull().default("org:member"),
    /** pending | accepted | revoked */
    invitationStatus: varchar("invitation_status", { length: 20 }).notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("invitations_org_idx").on(t.organizationId),
    uniqueIndex("invitations_org_email_uq").on(t.organizationId, t.email),
  ],
);

/* -------------------------------------------------------------- relations */

export const usersRelations = relations(users, ({ many }) => ({
  memberships: many(organizationMembers),
  decisions: many(decisionLogs),
  assessments: many(assessments),
}));

export const organizationsRelations = relations(organizations, ({ many }) => ({
  members: many(organizationMembers),
  decisions: many(decisionLogs),
  departments: many(departments),
}));

export const organizationMembersRelations = relations(organizationMembers, ({ one }) => ({
  organization: one(organizations, {
    fields: [organizationMembers.organizationId],
    references: [organizations.id],
  }),
  user: one(users, { fields: [organizationMembers.userId], references: [users.id] }),
}));

export const trainingSessionsRelations = relations(trainingSessions, ({ one }) => ({
  user: one(users, { fields: [trainingSessions.userId], references: [users.id] }),
  scenario: one(scenarios, {
    fields: [trainingSessions.scenarioId],
    references: [scenarios.id],
  }),
}));

/* ---------------------------------------------------------------- types */

export type User = typeof users.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type OrganizationMember = typeof organizationMembers.$inferSelect;
export type Department = typeof departments.$inferSelect;
export type Scenario = typeof scenarios.$inferSelect;
export type Assessment = typeof assessments.$inferSelect;
export type UserProgress = typeof userProgress.$inferSelect;
export type DecisionLog = typeof decisionLogs.$inferSelect;
export type TrainingSession = typeof trainingSessions.$inferSelect;
export type RiskIndicator = typeof riskIndicators.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type Invitation = typeof invitations.$inferSelect;

CREATE TYPE "Platform" AS ENUM ('YOUTUBE', 'TIKTOK', 'FACEBOOK', 'OTHER');

CREATE TYPE "ChannelStatus" AS ENUM ('ACTIVE', 'PAUSED', 'ARCHIVED');

CREATE TYPE "ProjectStatus" AS ENUM ('PLANNING', 'ACTIVE', 'PAUSED', 'DONE', 'CANCELLED');

CREATE TYPE "Priority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

CREATE TYPE "ContentStage" AS ENUM ('IDEA', 'RESEARCH', 'SCRIPT', 'PRODUCTION', 'EDITING', 'REVIEW', 'COMPLETED', 'SCHEDULED', 'PUBLISHED', 'ANALYSIS');

CREATE TYPE "VariantKind" AS ENUM ('ORIGINAL', 'YOUTUBE_FULL', 'TIKTOK_SHORT', 'TEASER', 'TRAILER', 'INTRO');

CREATE TYPE "TaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'WAITING', 'FINISHING', 'DONE', 'PAUSED');

CREATE TYPE "TaskGroup" AS ENUM ('CONTENT', 'VIDEO', 'EDITING', 'CHANNEL', 'MARKETING', 'FINANCE', 'RND');

CREATE TYPE "Recurrence" AS ENUM ('NONE', 'DAILY', 'WEEKLY', 'MONTHLY');

CREATE TYPE "StepStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE', 'SKIPPED');

CREATE TYPE "FileKind" AS ENUM ('RAW_VIDEO', 'FINAL_VIDEO', 'SCRIPT', 'IMAGE', 'THUMBNAIL', 'AUDIO', 'SUBTITLE', 'DOCUMENT', 'DESIGN', 'BRAND');

CREATE TYPE "PublishStatus" AS ENUM ('DRAFT', 'AWAITING_CONFIRMATION', 'UPLOADING', 'PROCESSING', 'PUBLISHED', 'FAILED', 'MANUAL');

CREATE TYPE "TxType" AS ENUM ('INCOME', 'EXPENSE');

CREATE TABLE "users" (
  "id" TEXT NOT NULL,
  "singleton" INTEGER NOT NULL DEFAULT 1,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "sessionVersion" INTEGER NOT NULL DEFAULT 1,
  "failedLogins" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "company_settings" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL DEFAULT 'YNK MEDIA HUB',
  "slogan" TEXT NOT NULL DEFAULT 'Kiến Tạo Nội Dung – Dẫn Lối Thành Công',
  "taxCode" TEXT,
  "address" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "company_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "system_settings" (
  "key" TEXT NOT NULL,
  "value" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "system_settings_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "channels" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "platform" "Platform" NOT NULL,
  "url" TEXT,
  "avatarUrl" TEXT,
  "description" TEXT,
  "topic" TEXT,
  "foundedOn" DATE,
  "status" "ChannelStatus" NOT NULL DEFAULT 'ACTIVE',
  "goal" TEXT,
  "followers" INTEGER NOT NULL DEFAULT 0,
  "views" BIGINT NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "channels_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "channel_connections" (
  "id" TEXT NOT NULL,
  "channelId" TEXT NOT NULL,
  "externalId" TEXT NOT NULL,
  "accessTokenEnc" TEXT NOT NULL,
  "refreshTokenEnc" TEXT,
  "expiresAt" TIMESTAMP(3),
  "scopes" TEXT[],
  "lastSyncAt" TIMESTAMP(3),
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "channel_connections_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "channel_metrics" (
  "id" TEXT NOT NULL,
  "channelId" TEXT NOT NULL,
  "date" DATE NOT NULL,
  "followers" INTEGER NOT NULL,
  "views" BIGINT NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'manual',
  CONSTRAINT "channel_metrics_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "projects" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "goal" TEXT,
  "description" TEXT,
  "budgetAmount" DECIMAL(15,0),
  "startDate" DATE,
  "deadline" DATE,
  "priority" "Priority" NOT NULL DEFAULT 'MEDIUM',
  "status" "ProjectStatus" NOT NULL DEFAULT 'PLANNING',
  "results" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "project_channels" (
  "projectId" TEXT NOT NULL,
  "channelId" TEXT NOT NULL,
  CONSTRAINT "project_channels_pkey" PRIMARY KEY ("projectId", "channelId")
);

CREATE TABLE "contents" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "channelId" TEXT,
  "projectId" TEXT,
  "parentId" TEXT,
  "variant" "VariantKind" NOT NULL DEFAULT 'ORIGINAL',
  "genre" TEXT,
  "topic" TEXT,
  "description" TEXT,
  "keywords" TEXT[],
  "hashtags" TEXT[],
  "stage" "ContentStage" NOT NULL DEFAULT 'IDEA',
  "producedOn" DATE,
  "plannedPublishOn" DATE,
  "productionCost" DECIMAL(15,0) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "contents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "scripts" (
  "id" TEXT NOT NULL,
  "contentId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "scripts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "content_versions" (
  "id" TEXT NOT NULL,
  "contentId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "note" TEXT,
  "snapshot" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "content_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "content_files" (
  "id" TEXT NOT NULL,
  "contentId" TEXT NOT NULL,
  "kind" "FileKind" NOT NULL,
  "storageKey" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "sizeBytes" BIGINT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "content_files_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "production_workflows" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "contentType" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "production_workflows_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "workflow_steps" (
  "id" TEXT NOT NULL,
  "workflowId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "defaultDays" INTEGER NOT NULL DEFAULT 1,
  "checklist" TEXT[],
  CONSTRAINT "workflow_steps_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "content_steps" (
  "id" TEXT NOT NULL,
  "contentId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "status" "StepStatus" NOT NULL DEFAULT 'TODO',
  "dueOn" DATE,
  "note" TEXT,
  "checklist" JSONB NOT NULL DEFAULT '[]',
  CONSTRAINT "content_steps_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tasks" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "group" "TaskGroup" NOT NULL DEFAULT 'CONTENT',
  "projectId" TEXT,
  "channelId" TEXT,
  "description" TEXT,
  "priority" "Priority" NOT NULL DEFAULT 'MEDIUM',
  "startDate" DATE,
  "deadline" DATE,
  "status" "TaskStatus" NOT NULL DEFAULT 'TODO',
  "progress" INTEGER NOT NULL DEFAULT 0,
  "notes" TEXT,
  "recurrence" "Recurrence" NOT NULL DEFAULT 'NONE',
  "attachments" TEXT[],
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "task_checklists" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "done" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "task_checklists_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "task_history" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "change" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "task_history_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "publishing_schedules" (
  "id" TEXT NOT NULL,
  "contentId" TEXT NOT NULL,
  "platform" "Platform" NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
  "confirmedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "publishing_schedules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "platform_posts" (
  "id" TEXT NOT NULL,
  "scheduleId" TEXT NOT NULL,
  "externalId" TEXT,
  "url" TEXT,
  "publishedAt" TIMESTAMP(3),
  "stats" JSONB,
  "error" TEXT,
  CONSTRAINT "platform_posts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "financial_transactions" (
  "id" TEXT NOT NULL,
  "type" "TxType" NOT NULL,
  "category" TEXT NOT NULL,
  "amount" DECIMAL(15,0) NOT NULL,
  "occurredOn" DATE NOT NULL,
  "note" TEXT,
  "channelId" TEXT,
  "projectId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "financial_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "budgets" (
  "id" TEXT NOT NULL,
  "projectId" TEXT,
  "category" TEXT,
  "periodStart" DATE NOT NULL,
  "periodEnd" DATE NOT NULL,
  "amount" DECIMAL(15,0) NOT NULL,
  CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "documents" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "folder" TEXT NOT NULL DEFAULT '/',
  "kind" "FileKind" NOT NULL DEFAULT 'DOCUMENT',
  "storageKey" TEXT NOT NULL,
  "sizeBytes" BIGINT NOT NULL,
  "tags" TEXT[],
  "version" INTEGER NOT NULL DEFAULT 1,
  "projectId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_conversations" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_messages" (
  "id" TEXT NOT NULL,
  "conversationId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_usage_logs" (
  "id" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "inputTokens" INTEGER NOT NULL,
  "outputTokens" INTEGER NOT NULL,
  "costUsd" DECIMAL(10,6) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_usage_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notifications" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "link" TEXT,
  "readAt" TIMESTAMP(3),
  "dedupeKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_logs" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "action" TEXT NOT NULL,
  "entity" TEXT NOT NULL,
  "entityId" TEXT,
  "detail" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_singleton_key" ON "users"("singleton");

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

CREATE UNIQUE INDEX "channel_connections_channelId_key" ON "channel_connections"("channelId");

CREATE UNIQUE INDEX "channel_metrics_channelId_date_key" ON "channel_metrics"("channelId", "date");

CREATE UNIQUE INDEX "contents_code_key" ON "contents"("code");

CREATE UNIQUE INDEX "scripts_contentId_version_key" ON "scripts"("contentId", "version");

CREATE UNIQUE INDEX "content_versions_contentId_version_key" ON "content_versions"("contentId", "version");

CREATE UNIQUE INDEX "workflow_steps_workflowId_position_key" ON "workflow_steps"("workflowId", "position");

CREATE UNIQUE INDEX "content_steps_contentId_position_key" ON "content_steps"("contentId", "position");

CREATE INDEX "tasks_status_deadline_idx" ON "tasks"("status", "deadline");

CREATE UNIQUE INDEX "platform_posts_scheduleId_key" ON "platform_posts"("scheduleId");

CREATE INDEX "financial_transactions_occurredOn_idx" ON "financial_transactions"("occurredOn");

CREATE UNIQUE INDEX "notifications_dedupeKey_key" ON "notifications"("dedupeKey");

ALTER TABLE "channel_connections" ADD CONSTRAINT "channel_connections_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "channel_metrics" ADD CONSTRAINT "channel_metrics_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_channels" ADD CONSTRAINT "project_channels_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_channels" ADD CONSTRAINT "project_channels_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "contents" ADD CONSTRAINT "contents_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "channels"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "contents" ADD CONSTRAINT "contents_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "contents" ADD CONSTRAINT "contents_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "contents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "scripts" ADD CONSTRAINT "scripts_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "content_versions" ADD CONSTRAINT "content_versions_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "content_files" ADD CONSTRAINT "content_files_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "workflow_steps" ADD CONSTRAINT "workflow_steps_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "production_workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "content_steps" ADD CONSTRAINT "content_steps_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "channels"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "task_checklists" ADD CONSTRAINT "task_checklists_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "task_history" ADD CONSTRAINT "task_history_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "publishing_schedules" ADD CONSTRAINT "publishing_schedules_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "platform_posts" ADD CONSTRAINT "platform_posts_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "publishing_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "channels"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "budgets" ADD CONSTRAINT "budgets_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "documents" ADD CONSTRAINT "documents_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

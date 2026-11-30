CREATE TABLE "organization_secret_events" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"secret_id" text,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"action" text NOT NULL,
	"actor_id" text,
	"actor_role" text,
	"ip_address" text,
	"user_agent" text,
	"metadata" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organization_secrets" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"ciphertext" text NOT NULL,
	"key_id" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by" text,
	"updated_by" text,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shoetech_connections" ALTER COLUMN "password_ciphertext" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "shoetech_connections" ADD COLUMN "secret_id" text;--> statement-breakpoint
ALTER TABLE "organization_secret_events" ADD CONSTRAINT "organization_secret_events_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_secret_events" ADD CONSTRAINT "organization_secret_events_secret_id_organization_secrets_id_fk" FOREIGN KEY ("secret_id") REFERENCES "public"."organization_secrets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_secret_events" ADD CONSTRAINT "organization_secret_events_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_secrets" ADD CONSTRAINT "organization_secrets_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_secrets" ADD CONSTRAINT "organization_secrets_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_secrets" ADD CONSTRAINT "organization_secrets_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_secret_events_org_created" ON "organization_secret_events" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_secret_events_secret" ON "organization_secret_events" USING btree ("secret_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_organization_secrets_org_kind_name" ON "organization_secrets" USING btree ("organization_id","kind","name");--> statement-breakpoint
CREATE INDEX "idx_organization_secrets_org" ON "organization_secrets" USING btree ("organization_id");--> statement-breakpoint
ALTER TABLE "shoetech_connections" ADD CONSTRAINT "shoetech_connections_secret_id_organization_secrets_id_fk" FOREIGN KEY ("secret_id") REFERENCES "public"."organization_secrets"("id") ON DELETE set null ON UPDATE no action;
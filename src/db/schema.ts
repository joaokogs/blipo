import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["admin", "stall"]);

export const stalls = pgTable("stalls", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  category: text("category"),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    email: text("email").notNull(),
    role: userRole("role").notNull().default("stall"),
    stallId: uuid("stall_id").references(() => stalls.id, { onDelete: "set null" }),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    lastAccessAt: timestamp("last_access_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("profiles_email_unique").on(sql`lower(${table.email})`),
    uniqueIndex("profiles_stall_unique")
      .on(table.stallId)
      .where(sql`${table.stallId} is not null`),
  ],
);

export const accessEvents = pgTable(
  "access_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    stallId: uuid("stall_id").references(() => stalls.id, { onDelete: "set null" }),
    actorId: uuid("actor_id"),
    email: text("email").notNull(),
    kind: text("kind").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("access_events_stall_idx").on(table.stallId, table.createdAt),
    check(
      "access_events_kind_check",
      sql`${table.kind} in ('temp_password_sent','stall_enabled','stall_disabled','password_changed','login')`,
    ),
  ],
);

export type Stall = typeof stalls.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type AccessEvent = typeof accessEvents.$inferSelect;

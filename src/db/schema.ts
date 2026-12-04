import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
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

export const orderStatus = pgEnum("order_status", [
  "received",
  "preparing",
  "ready",
  "picked_up",
  "cancelled",
]);

export const menuItems = pgTable(
  "menu_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    stallId: uuid("stall_id")
      .notNull()
      .references(() => stalls.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category").notNull().default("Destaques"),
    priceCents: integer("price_cents").notNull(),
    available: boolean("available").notNull().default(true),
    featured: boolean("featured").notNull().default(false),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("menu_items_stall_name_unique").on(table.stallId, table.name),
    index("menu_items_stall_idx").on(table.stallId, table.position),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    stallId: uuid("stall_id")
      .notNull()
      .references(() => stalls.id, { onDelete: "cascade" }),
    code: text("code").notNull().unique(),
    pickupCode: text("pickup_code").notNull(),
    customerName: text("customer_name"),
    status: orderStatus("status").notNull().default("received"),
    totalCents: integer("total_cents").notNull(),
    paymentMethod: text("payment_method").notNull().default("pix"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readyAt: timestamp("ready_at", { withTimezone: true }),
    pickedUpAt: timestamp("picked_up_at", { withTimezone: true }),
  },
  (table) => [
    index("orders_stall_created_idx").on(table.stallId, table.createdAt),
    index("orders_stall_status_idx").on(table.stallId, table.status),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    menuItemId: uuid("menu_item_id").references(() => menuItems.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    quantity: integer("quantity").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    notes: text("notes"),
  },
  (table) => [index("order_items_order_idx").on(table.orderId)],
);

export type Stall = typeof stalls.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type AccessEvent = typeof accessEvents.$inferSelect;
export type MenuItem = typeof menuItems.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;

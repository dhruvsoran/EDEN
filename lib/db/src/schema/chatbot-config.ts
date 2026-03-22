import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const chatbotConfigTable = pgTable("chatbot_config", {
  id: serial("id").primaryKey(),
  configKey: text("config_key").notNull().unique(),
  configValue: text("config_value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type ChatbotConfig = typeof chatbotConfigTable.$inferSelect;

import { pgTable, text, integer, real, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const markets = pgTable("markets", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  symbol: text("symbol").notNull(),
  name: text("name").notNull(),
  price: real("price").notNull(),
  totalSupply: real("total_supply").notNull(),
  totalBorrow: real("total_borrow").notNull(),
  supplyApy: real("supply_apy").notNull(),
  borrowApy: real("borrow_apy").notNull(),
  utilization: real("utilization").notNull(),
  ltv: real("ltv").notNull(),
  liquidationThreshold: real("liquidation_threshold").notNull(),
  liquidationBonus: real("liquidation_bonus").notNull(),
  reserveFactor: real("reserve_factor").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

export const userPositions = pgTable("user_positions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  marketId: integer("market_id").notNull(),
  type: text("type").notNull(),
  amount: real("amount").notNull(),
  valueUsd: real("value_usd").notNull(),
  apy: real("apy").notNull(),
  isCollateral: boolean("is_collateral").notNull().default(true),
});

export const activities = pgTable("activities", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  type: text("type").notNull(),
  asset: text("asset").notNull(),
  amount: real("amount").notNull(),
  valueUsd: real("value_usd").notNull(),
  timestamp: text("timestamp").notNull(),
  txHash: text("tx_hash").notNull(),
});

export const stakingInfo = pgTable("staking_info", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  token: text("token").notNull(),
  stakedAmount: real("staked_amount").notNull(),
  apr: real("apr").notNull(),
  rewardsEarned: real("rewards_earned").notNull(),
  totalStaked: real("total_staked").notNull(),
});

export const proposals = pgTable("proposals", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull(),
  votesFor: integer("votes_for").notNull(),
  votesAgainst: integer("votes_against").notNull(),
  endDate: text("end_date").notNull(),
});

export const insertMarketSchema = createInsertSchema(markets).omit({ id: true });
export const insertPositionSchema = createInsertSchema(userPositions).omit({ id: true });
export const insertActivitySchema = createInsertSchema(activities).omit({ id: true });
export const insertStakingSchema = createInsertSchema(stakingInfo).omit({ id: true });
export const insertProposalSchema = createInsertSchema(proposals).omit({ id: true });

export type Market = typeof markets.$inferSelect;
export type InsertMarket = z.infer<typeof insertMarketSchema>;
export type UserPosition = typeof userPositions.$inferSelect;
export type InsertPosition = z.infer<typeof insertPositionSchema>;
export type Activity = typeof activities.$inferSelect;
export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type StakingInfo = typeof stakingInfo.$inferSelect;
export type InsertStaking = z.infer<typeof insertStakingSchema>;
export type Proposal = typeof proposals.$inferSelect;
export type InsertProposal = z.infer<typeof insertProposalSchema>;

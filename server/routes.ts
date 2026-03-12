import type { Express } from "express";
import { type Server } from "http";
import { storage } from "./storage";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.get("/api/markets", async (_req, res) => {
    const markets = await storage.getMarkets();
    res.json(markets);
  });

  app.get("/api/markets/:id", async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const market = await storage.getMarket(id);
    if (!market) return res.status(404).json({ message: "Market not found" });
    res.json(market);
  });

  app.get("/api/positions", async (_req, res) => {
    const positions = await storage.getPositions();
    res.json(positions);
  });

  app.post("/api/positions", async (req, res) => {
    const position = await storage.createPosition(req.body);
    res.status(201).json(position);
  });

  app.delete("/api/positions/:id", async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const deleted = await storage.deletePosition(id);
    if (!deleted) return res.status(404).json({ message: "Position not found" });
    res.json({ success: true });
  });

  app.patch("/api/positions/:id/collateral", async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const { isCollateral } = req.body;
    const updated = await storage.updatePositionCollateral(id, isCollateral);
    if (!updated) return res.status(404).json({ message: "Position not found" });
    res.json(updated);
  });

  app.get("/api/activities", async (_req, res) => {
    const activities = await storage.getActivities();
    res.json(activities);
  });

  app.get("/api/staking", async (_req, res) => {
    const staking = await storage.getStaking();
    res.json(staking);
  });

  app.get("/api/proposals", async (_req, res) => {
    const proposals = await storage.getProposals();
    res.json(proposals);
  });

  app.post("/api/proposals/:id/vote", async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const { vote } = req.body;
    if (vote !== "for" && vote !== "against") {
      return res.status(400).json({ message: "Vote must be 'for' or 'against'" });
    }
    const updated = await storage.voteOnProposal(id, vote);
    if (!updated) return res.status(404).json({ message: "Proposal not found" });
    res.json(updated);
  });

  app.get("/api/stats", async (_req, res) => {
    const stats = await storage.getStats();
    res.json(stats);
  });

  return httpServer;
}

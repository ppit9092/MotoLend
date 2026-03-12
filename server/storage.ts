import type {
  Market, InsertMarket,
  UserPosition, InsertPosition,
  Activity, InsertActivity,
  StakingInfo, InsertStaking,
  Proposal, InsertProposal,
} from "@shared/schema";

export interface IStorage {
  getMarkets(): Promise<Market[]>;
  getMarket(id: number): Promise<Market | undefined>;
  getPositions(): Promise<UserPosition[]>;
  createPosition(pos: InsertPosition): Promise<UserPosition>;
  deletePosition(id: number): Promise<boolean>;
  updatePositionCollateral(id: number, isCollateral: boolean): Promise<UserPosition | undefined>;
  getActivities(): Promise<Activity[]>;
  getStaking(): Promise<StakingInfo[]>;
  getProposals(): Promise<Proposal[]>;
  voteOnProposal(id: number, vote: "for" | "against"): Promise<Proposal | undefined>;
  getStats(): Promise<{ tvl: number; totalSupplied: number; totalBorrowed: number; lendPrice: number }>;
}

export class MemStorage implements IStorage {
  private markets: Map<number, Market> = new Map();
  private positions: Map<number, UserPosition> = new Map();
  private activitiesList: Map<number, Activity> = new Map();
  private stakingList: Map<number, StakingInfo> = new Map();
  private proposalsList: Map<number, Proposal> = new Map();
  private nextPositionId = 100;
  private nextActivityId = 100;

  constructor() {
    this.seed();
  }

  private seed() {
    const marketsData: Market[] = [
      {
        id: 1, symbol: "WBTC", name: "Wrapped Bitcoin", price: 65000,
        totalSupply: 45.2, totalBorrow: 12.8, supplyApy: 2.4, borrowApy: 4.8,
        utilization: 28.3, ltv: 75, liquidationThreshold: 80, liquidationBonus: 5,
        reserveFactor: 15, isActive: true,
      },
      {
        id: 2, symbol: "MOTO", name: "MotoSwap", price: 0.42,
        totalSupply: 4200000, totalBorrow: 1800000, supplyApy: 8.2, borrowApy: 12.5,
        utilization: 42.9, ltv: 50, liquidationThreshold: 60, liquidationBonus: 10,
        reserveFactor: 20, isActive: true,
      },
      {
        id: 3, symbol: "USDT", name: "Tether USD", price: 1.0,
        totalSupply: 3200000, totalBorrow: 2100000, supplyApy: 5.6, borrowApy: 7.8,
        utilization: 65.6, ltv: 80, liquidationThreshold: 85, liquidationBonus: 5,
        reserveFactor: 10, isActive: true,
      },
      {
        id: 4, symbol: "PILL", name: "PillMap", price: 0.085,
        totalSupply: 8500000, totalBorrow: 2200000, supplyApy: 11.3, borrowApy: 18.7,
        utilization: 25.9, ltv: 40, liquidationThreshold: 50, liquidationBonus: 15,
        reserveFactor: 20, isActive: true,
      },
      {
        id: 5, symbol: "OTIS", name: "Otis Protocol", price: 0.15,
        totalSupply: 6000000, totalBorrow: 1500000, supplyApy: 9.1, borrowApy: 14.2,
        utilization: 25.0, ltv: 45, liquidationThreshold: 55, liquidationBonus: 12,
        reserveFactor: 18, isActive: true,
      },
    ];
    marketsData.forEach(m => this.markets.set(m.id, m));

    const positionsData: UserPosition[] = [
      { id: 1, marketId: 1, type: "supply", amount: 0.85, valueUsd: 55250, apy: 2.4, isCollateral: true },
      { id: 2, marketId: 3, type: "supply", amount: 12000, valueUsd: 12000, apy: 5.6, isCollateral: true },
      { id: 3, marketId: 2, type: "supply", amount: 50000, valueUsd: 21000, apy: 8.2, isCollateral: false },
      { id: 4, marketId: 3, type: "borrow", amount: 8500, valueUsd: 8500, apy: 7.8, isCollateral: false },
      { id: 5, marketId: 2, type: "borrow", amount: 25000, valueUsd: 10500, apy: 12.5, isCollateral: false },
    ];
    positionsData.forEach(p => this.positions.set(p.id, p));

    const activitiesData: Activity[] = [
      { id: 1, type: "supply", asset: "WBTC", amount: 0.5, valueUsd: 32500, timestamp: "2026-03-12T10:30:00Z", txHash: "0xabc1...def1" },
      { id: 2, type: "borrow", asset: "USDT", amount: 8500, valueUsd: 8500, timestamp: "2026-03-12T09:15:00Z", txHash: "0xabc2...def2" },
      { id: 3, type: "supply", asset: "MOTO", amount: 50000, valueUsd: 21000, timestamp: "2026-03-11T22:45:00Z", txHash: "0xabc3...def3" },
      { id: 4, type: "repay", asset: "USDT", amount: 2000, valueUsd: 2000, timestamp: "2026-03-11T18:20:00Z", txHash: "0xabc4...def4" },
      { id: 5, type: "withdraw", asset: "WBTC", amount: 0.1, valueUsd: 6500, timestamp: "2026-03-11T14:10:00Z", txHash: "0xabc5...def5" },
      { id: 6, type: "liquidation", asset: "PILL", amount: 120000, valueUsd: 10200, timestamp: "2026-03-10T08:55:00Z", txHash: "0xabc6...def6" },
      { id: 7, type: "supply", asset: "USDT", amount: 15000, valueUsd: 15000, timestamp: "2026-03-10T06:30:00Z", txHash: "0xabc7...def7" },
      { id: 8, type: "borrow", asset: "MOTO", amount: 25000, valueUsd: 10500, timestamp: "2026-03-09T20:00:00Z", txHash: "0xabc8...def8" },
    ];
    activitiesData.forEach(a => this.activitiesList.set(a.id, a));

    const stakingData: StakingInfo[] = [
      { id: 1, token: "LEND", stakedAmount: 125000, apr: 18.5, rewardsEarned: 4320, totalStaked: 42000000 },
      { id: 2, token: "MOTO", stakedAmount: 80000, apr: 12.3, rewardsEarned: 2150, totalStaked: 28000000 },
    ];
    stakingData.forEach(s => this.stakingList.set(s.id, s));

    const proposalsData: Proposal[] = [
      { id: 1, title: "Add RUNES as collateral asset", description: "Proposal to add RUNES token as a supported collateral asset with 35% LTV and 45% liquidation threshold.", status: "active", votesFor: 2840000, votesAgainst: 890000, endDate: "2026-03-18T00:00:00Z" },
      { id: 2, title: "Reduce WBTC reserve factor to 10%", description: "Lower the WBTC reserve factor from 15% to 10% to increase supply APY for depositors.", status: "active", votesFor: 4200000, votesAgainst: 1100000, endDate: "2026-03-20T00:00:00Z" },
      { id: 3, title: "Increase MOTO LTV to 55%", description: "Increase MOTO loan-to-value ratio from 50% to 55% based on improved liquidity conditions.", status: "passed", votesFor: 5600000, votesAgainst: 420000, endDate: "2026-03-08T00:00:00Z" },
      { id: 4, title: "Flash loan fee reduction to 0.05%", description: "Reduce flash loan fees from 0.09% to 0.05% to increase protocol competitiveness.", status: "rejected", votesFor: 1200000, votesAgainst: 3800000, endDate: "2026-03-05T00:00:00Z" },
    ];
    proposalsData.forEach(p => this.proposalsList.set(p.id, p));
  }

  async getMarkets(): Promise<Market[]> {
    return Array.from(this.markets.values());
  }

  async getMarket(id: number): Promise<Market | undefined> {
    return this.markets.get(id);
  }

  async getPositions(): Promise<UserPosition[]> {
    return Array.from(this.positions.values());
  }

  async createPosition(pos: InsertPosition): Promise<UserPosition> {
    const id = this.nextPositionId++;
    const position: UserPosition = { ...pos, id };
    this.positions.set(id, position);

    const activity: Activity = {
      id: this.nextActivityId++,
      type: pos.type,
      asset: (() => {
        const market = this.markets.get(pos.marketId);
        return market ? market.symbol : "UNKNOWN";
      })(),
      amount: pos.amount,
      valueUsd: pos.valueUsd,
      timestamp: new Date().toISOString(),
      txHash: `0x${Math.random().toString(16).slice(2, 10)}...${Math.random().toString(16).slice(2, 6)}`,
    };
    this.activitiesList.set(activity.id, activity);

    return position;
  }

  async deletePosition(id: number): Promise<boolean> {
    const pos = this.positions.get(id);
    if (!pos) return false;

    const actType = pos.type === "supply" ? "withdraw" : "repay";
    const market = this.markets.get(pos.marketId);
    const activity: Activity = {
      id: this.nextActivityId++,
      type: actType,
      asset: market ? market.symbol : "UNKNOWN",
      amount: pos.amount,
      valueUsd: pos.valueUsd,
      timestamp: new Date().toISOString(),
      txHash: `0x${Math.random().toString(16).slice(2, 10)}...${Math.random().toString(16).slice(2, 6)}`,
    };
    this.activitiesList.set(activity.id, activity);

    return this.positions.delete(id);
  }

  async updatePositionCollateral(id: number, isCollateral: boolean): Promise<UserPosition | undefined> {
    const pos = this.positions.get(id);
    if (!pos) return undefined;
    const updated = { ...pos, isCollateral };
    this.positions.set(id, updated);
    return updated;
  }

  async getActivities(): Promise<Activity[]> {
    return Array.from(this.activitiesList.values()).sort((a, b) =>
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  async getStaking(): Promise<StakingInfo[]> {
    return Array.from(this.stakingList.values());
  }

  async getProposals(): Promise<Proposal[]> {
    return Array.from(this.proposalsList.values());
  }

  async voteOnProposal(id: number, vote: "for" | "against"): Promise<Proposal | undefined> {
    const proposal = this.proposalsList.get(id);
    if (!proposal) return undefined;
    const updated = {
      ...proposal,
      votesFor: vote === "for" ? proposal.votesFor + 10000 : proposal.votesFor,
      votesAgainst: vote === "against" ? proposal.votesAgainst + 10000 : proposal.votesAgainst,
    };
    this.proposalsList.set(id, updated);
    return updated;
  }

  async getStats() {
    const mkts = Array.from(this.markets.values());
    const totalSupplied = mkts.reduce((sum, m) => sum + m.totalSupply * m.price, 0);
    const totalBorrowed = mkts.reduce((sum, m) => sum + m.totalBorrow * m.price, 0);
    return {
      tvl: totalSupplied - totalBorrowed,
      totalSupplied,
      totalBorrowed,
      lendPrice: 0.42,
    };
  }
}

export const storage = new MemStorage();

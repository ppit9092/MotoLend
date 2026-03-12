import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  TrendingUp,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Shield,
} from "lucide-react";
import { useMarkets, usePositions, useActivities, useStats, formatUsd, formatNumber, formatCompact } from "@/lib/hooks";
import { Link } from "wouter";
import { useWallet } from "@/hooks/useOnChainData";

function generateRateData() {
  const data = [];
  for (let u = 0; u <= 100; u += 2) {
    const optimalU = 80;
    const baseRate = 2;
    const slope1 = 4;
    const slope2 = 75;
    let rate: number;
    if (u <= optimalU) {
      rate = baseRate + (u / optimalU) * slope1;
    } else {
      rate = baseRate + slope1 + ((u - optimalU) / (100 - optimalU)) * slope2;
    }
    data.push({ utilization: u, rate: parseFloat(rate.toFixed(2)) });
  }
  return data;
}

const rateData = generateRateData();

function HealthFactorGauge({ value }: { value: number }) {
  const clampedVal = Math.min(Math.max(value, 0), 3);
  const pct = (clampedVal / 3) * 100;
  const color = value > 1.5 ? "hsl(180 70% 40%)" : value > 1.0 ? "hsl(40 90% 50%)" : "hsl(0 84% 50%)";
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (pct / 100) * circumference * 0.75;

  return (
    <div className="relative w-32 h-32 mx-auto" data-testid="health-factor-gauge">
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-[135deg]">
        <circle cx="50" cy="50" r="45" fill="none" stroke="hsl(240 6% 15%)" strokeWidth="8" strokeDasharray={`${circumference * 0.75} ${circumference * 0.25}`} strokeLinecap="round" />
        <circle cx="50" cy="50" r="45" fill="none" stroke={color} strokeWidth="8" strokeDasharray={`${circumference * 0.75} ${circumference * 0.25}`} strokeDashoffset={strokeDashoffset} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold" style={{ color }}>{value.toFixed(2)}</span>
        <span className="text-xs text-muted-foreground">Health Factor</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: markets, isLoading: marketsLoading } = useMarkets();
  const { data: positions, isLoading: positionsLoading } = usePositions();
  const { data: activities, isLoading: activitiesLoading } = useActivities();
  const { data: stats, isLoading: statsLoading } = useStats();
  const { isConnected, walletBalance } = useWallet();

  const btcBalance = isConnected && walletBalance?.total != null
    ? (walletBalance.total / 1e8)
    : null;

  const supplyPositions = positions?.filter(p => p.type === "supply") ?? [];
  const borrowPositions = positions?.filter(p => p.type === "borrow") ?? [];
  const totalSupplyValue = supplyPositions.reduce((s, p) => s + p.valueUsd, 0);
  const totalBorrowValue = borrowPositions.reduce((s, p) => s + p.valueUsd, 0);
  const netWorth = totalSupplyValue - totalBorrowValue;

  const collateralValue = supplyPositions.filter(p => p.isCollateral).reduce((s, p) => s + p.valueUsd, 0);
  const healthFactor = totalBorrowValue > 0 ? (collateralValue * 0.8) / totalBorrowValue : 99;

  const weightedSupplyApy = totalSupplyValue > 0
    ? supplyPositions.reduce((s, p) => s + p.apy * p.valueUsd, 0) / totalSupplyValue
    : 0;
  const weightedBorrowApy = totalBorrowValue > 0
    ? borrowPositions.reduce((s, p) => s + p.apy * p.valueUsd, 0) / totalBorrowValue
    : 0;
  const netApy = totalSupplyValue > 0
    ? ((weightedSupplyApy * totalSupplyValue - weightedBorrowApy * totalBorrowValue) / totalSupplyValue)
    : 0;

  const activityTypeConfig: Record<string, { color: string; icon: string }> = {
    supply: { color: "text-emerald-400", icon: "+" },
    borrow: { color: "text-amber-400", icon: "-" },
    repay: { color: "text-blue-400", icon: "+" },
    withdraw: { color: "text-orange-400", icon: "-" },
    liquidation: { color: "text-red-400", icon: "!" },
  };

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {/* Protocol Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4" data-testid="protocol-stats">
        {statsLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}><CardContent className="p-4"><Skeleton className="h-12 w-full" /></CardContent></Card>
          ))
        ) : (
          <>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                  <Shield className="h-4 w-4" /> TVL
                </div>
                <div className="text-xl font-bold" data-testid="stat-tvl">{formatUsd(stats?.tvl ?? 0)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                  <ArrowUpRight className="h-4 w-4 text-emerald-400" /> Total Supplied
                </div>
                <div className="text-xl font-bold" data-testid="stat-supplied">{formatUsd(stats?.totalSupplied ?? 0)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                  <ArrowDownRight className="h-4 w-4 text-amber-400" /> Total Borrowed
                </div>
                <div className="text-xl font-bold" data-testid="stat-borrowed">{formatUsd(stats?.totalBorrowed ?? 0)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                  <DollarSign className="h-4 w-4 text-primary" /> LEND Price
                </div>
                <div className="text-xl font-bold" data-testid="stat-lend-price">${stats?.lendPrice.toFixed(2)}</div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Portfolio Summary */}
        <Card className="lg:col-span-1" data-testid="portfolio-summary">
          <CardHeader>
            <CardTitle className="text-base">Your Portfolio</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {positionsLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <>
                <HealthFactorGauge value={Math.min(healthFactor, 3)} />
                <div className="space-y-3">
                  {btcBalance !== null && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Wallet BTC</span>
                      <span className="font-semibold text-primary">{btcBalance.toFixed(4)} BTC</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Net Worth</span>
                    <span className="font-semibold">{formatUsd(netWorth)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Net APY</span>
                    <span className="font-semibold text-emerald-400">{netApy.toFixed(2)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Supply Balance</span>
                    <span className="font-semibold">{formatUsd(totalSupplyValue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Borrow Balance</span>
                    <span className="font-semibold">{formatUsd(totalBorrowValue)}</span>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Market Overview Table */}
        <Card className="lg:col-span-2" data-testid="market-overview">
          <CardHeader>
            <CardTitle className="text-base">Market Overview</CardTitle>
          </CardHeader>
          <CardContent>
            {marketsLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Asset</TableHead>
                      <TableHead className="text-right">Total Supply</TableHead>
                      <TableHead className="text-right">Supply APY</TableHead>
                      <TableHead className="text-right">Total Borrow</TableHead>
                      <TableHead className="text-right">Borrow APY</TableHead>
                      <TableHead className="text-right">LTV</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {markets?.map(market => (
                      <TableRow key={market.id} className="cursor-pointer hover:bg-muted/30" data-testid={`market-row-${market.symbol}`}>
                        <TableCell>
                          <Link href={`/markets`}>
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
                                {market.symbol.slice(0, 2)}
                              </div>
                              <div>
                                <div className="font-medium">{market.symbol}</div>
                                <div className="text-xs text-muted-foreground">{market.name}</div>
                              </div>
                            </div>
                          </Link>
                        </TableCell>
                        <TableCell className="text-right">{formatUsd(market.totalSupply * market.price)}</TableCell>
                        <TableCell className="text-right text-emerald-400">{market.supplyApy.toFixed(1)}%</TableCell>
                        <TableCell className="text-right">{formatUsd(market.totalBorrow * market.price)}</TableCell>
                        <TableCell className="text-right text-amber-400">{market.borrowApy.toFixed(1)}%</TableCell>
                        <TableCell className="text-right">{market.ltv}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Interest Rate Chart */}
        <Card data-testid="interest-rate-chart">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Interest Rate Model
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={rateData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="rateGradient" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="hsl(40 90% 50%)" stopOpacity={0.4} />
                    <stop offset="80%" stopColor="hsl(40 90% 50%)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="hsl(0 84% 50%)" stopOpacity={0.6} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 6% 15%)" />
                <XAxis dataKey="utilization" tickFormatter={v => `${v}%`} stroke="hsl(240 5% 55%)" fontSize={12} />
                <YAxis tickFormatter={v => `${v}%`} stroke="hsl(240 5% 55%)" fontSize={12} />
                <Tooltip
                  contentStyle={{ background: "hsl(240 10% 9%)", border: "1px solid hsl(240 6% 15%)", borderRadius: "8px", color: "hsl(0 0% 95%)" }}
                  formatter={(value: number) => [`${value}%`, "Borrow Rate"]}
                  labelFormatter={(label) => `Utilization: ${label}%`}
                />
                <Area type="monotone" dataKey="rate" stroke="hsl(40 90% 50%)" fill="url(#rateGradient)" strokeWidth={2} />
                {/* Kink indicator line at 80% */}
                <Area type="monotone" dataKey={() => null} />
              </AreaChart>
            </ResponsiveContainer>
            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-primary" />
                Optimal utilization: 80%
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-destructive" />
                Steep slope after kink
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card data-testid="recent-activity">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activitiesLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
                {activities?.slice(0, 8).map(act => {
                  const cfg = activityTypeConfig[act.type] ?? { color: "text-muted-foreground", icon: "?" };
                  return (
                    <div key={act.id} className="flex items-center justify-between py-2 border-b border-border last:border-0" data-testid={`activity-${act.id}`}>
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-bold ${cfg.color}`}>
                          {cfg.icon}
                        </div>
                        <div>
                          <div className="text-sm font-medium capitalize">{act.type}</div>
                          <div className="text-xs text-muted-foreground">{act.asset} · {act.txHash}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-sm font-medium ${cfg.color}`}>
                          {formatNumber(act.amount)} {act.asset}
                        </div>
                        <div className="text-xs text-muted-foreground">{formatUsd(act.valueUsd)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

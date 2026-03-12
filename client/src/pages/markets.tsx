import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { ArrowUpRight, ArrowDownRight, TrendingUp, Info, Wallet } from "lucide-react";
import { useMarkets, usePositions, useCreatePosition, formatUsd, formatNumber } from "@/lib/hooks";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useOnChainData";
import { simulateSupply, simulateBorrow, sendSimulatedTx, toTokenAmount, TOKEN_ADDRESS_MAP } from "@/lib/opnet";
import type { Market } from "@shared/schema";

function generateMarketRateData(utilization: number) {
  const data = [];
  for (let u = 0; u <= 100; u += 2) {
    const baseRate = 2;
    const slope1 = 4;
    const slope2 = 75;
    let rate: number;
    if (u <= 80) {
      rate = baseRate + (u / 80) * slope1;
    } else {
      rate = baseRate + slope1 + ((u - 80) / 20) * slope2;
    }
    data.push({ utilization: u, rate: parseFloat(rate.toFixed(2)) });
  }
  return data;
}

interface ActionDialogProps {
  market: Market;
  type: "supply" | "borrow";
  open: boolean;
  onClose: () => void;
}

function ActionDialog({ market, type, open, onClose }: ActionDialogProps) {
  const [amount, setAmount] = useState("");
  const [txPending, setTxPending] = useState(false);
  const { toast } = useToast();
  const createPosition = useCreatePosition();
  const { isConnected, address, provider, network, walletAddress } = useWallet();

  const numAmount = parseFloat(amount) || 0;
  const valueUsd = numAmount * market.price;
  const apy = type === "supply" ? market.supplyApy : market.borrowApy;
  const maxAmount = type === "supply" ? 10 / market.price * 10000 : market.totalSupply * 0.3;
  const sliderMax = Math.min(maxAmount, type === "supply" ? 100000 / market.price : 50000 / market.price);

  const handleSubmit = async () => {
    if (numAmount <= 0) return;

    // If wallet is connected, attempt on-chain transaction
    if (isConnected && provider && network && address && walletAddress) {
      setTxPending(true);
      try {
        const tokenAddr = TOKEN_ADDRESS_MAP[market.symbol];
        const rawAmount = toTokenAmount(numAmount, 18); // TODO: read actual decimals

        const simulation = type === "supply"
          ? await simulateSupply(tokenAddr, rawAmount, provider, network, address)
          : await simulateBorrow(tokenAddr, rawAmount, provider, network, address);

        if (simulation) {
          // Contracts are deployed — send real transaction
          const receipt = await sendSimulatedTx(simulation, { network, walletAddress });
          toast({
            title: `${type === "supply" ? "Supplied" : "Borrowed"} ${formatNumber(numAmount)} ${market.symbol}`,
            description: `TX: ${receipt.transactionId}`,
          });
          setAmount("");
          onClose();
          return;
        }

        // Contracts not yet deployed — fall through to mock backend
        toast({
          title: "On-chain contracts not yet deployed",
          description: "Using mock backend for demo. Transaction recorded locally.",
        });
      } catch (err) {
        console.error("[markets] on-chain tx failed:", err);
        toast({
          title: "On-chain transaction failed",
          description: "Falling back to mock backend.",
          variant: "destructive",
        });
      } finally {
        setTxPending(false);
      }
    }

    // Fallback: use mock backend
    try {
      await createPosition.mutateAsync({
        marketId: market.id,
        type,
        amount: numAmount,
        valueUsd,
        apy,
        isCollateral: type === "supply",
      });
      toast({
        title: `${type === "supply" ? "Supplied" : "Borrowed"} ${formatNumber(numAmount)} ${market.symbol}`,
        description: `Value: ${formatUsd(valueUsd)}`,
      });
      setAmount("");
      onClose();
    } catch {
      toast({ title: "Transaction failed", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md" data-testid={`${type}-dialog`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {type === "supply" ? (
              <ArrowUpRight className="h-5 w-5 text-emerald-400" />
            ) : (
              <ArrowDownRight className="h-5 w-5 text-amber-400" />
            )}
            {type === "supply" ? "Supply" : "Borrow"} {market.symbol}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">Amount</label>
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                data-testid={`${type}-amount-input`}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setAmount(sliderMax.toFixed(market.price >= 1000 ? 4 : 2))}
                data-testid={`${type}-max-btn`}
              >
                Max
              </Button>
            </div>
          </div>

          <Slider
            value={[numAmount]}
            min={0}
            max={sliderMax}
            step={sliderMax / 100}
            onValueChange={([v]) => setAmount(v.toFixed(market.price >= 1000 ? 4 : 2))}
            data-testid={`${type}-slider`}
          />

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">USD Value</span>
              <span>{formatUsd(valueUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{type === "supply" ? "Supply" : "Borrow"} APY</span>
              <span className={type === "supply" ? "text-emerald-400" : "text-amber-400"}>
                {apy.toFixed(2)}%
              </span>
            </div>
            {type === "supply" && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">mToken Received</span>
                <span>{numAmount > 0 ? formatNumber(numAmount * 0.98) : "0.00"} m{market.symbol}</span>
              </div>
            )}
            {type === "borrow" && (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Collateral Required</span>
                  <span>{formatUsd(valueUsd / (market.ltv / 100))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Health Factor Impact</span>
                  <span className="text-amber-400">Decreases</span>
                </div>
              </>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={onClose} data-testid={`${type}-cancel-btn`}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={numAmount <= 0 || createPosition.isPending || txPending}
            className={type === "supply" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-primary hover:bg-primary/90"}
            data-testid={`${type}-confirm-btn`}
          >
            {(createPosition.isPending || txPending) ? "Processing..." : `${type === "supply" ? "Supply" : "Borrow"} ${market.symbol}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MarketDetailDialog({ market, open, onClose }: { market: Market; open: boolean; onClose: () => void }) {
  const rateData = generateMarketRateData(market.utilization);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg" data-testid="market-detail-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
              {market.symbol.slice(0, 2)}
            </div>
            {market.name} ({market.symbol})
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/30 rounded-lg p-3">
              <div className="text-xs text-muted-foreground">Price</div>
              <div className="text-lg font-bold">${formatNumber(market.price)}</div>
            </div>
            <div className="bg-muted/30 rounded-lg p-3">
              <div className="text-xs text-muted-foreground">Utilization</div>
              <div className="text-lg font-bold">{market.utilization.toFixed(1)}%</div>
            </div>
            <div className="bg-muted/30 rounded-lg p-3">
              <div className="text-xs text-muted-foreground">LTV / Liq. Threshold</div>
              <div className="text-lg font-bold">{market.ltv}% / {market.liquidationThreshold}%</div>
            </div>
            <div className="bg-muted/30 rounded-lg p-3">
              <div className="text-xs text-muted-foreground">Liq. Bonus / Reserve</div>
              <div className="text-lg font-bold">{market.liquidationBonus}% / {market.reserveFactor}%</div>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-medium mb-2">Utilization Rate Chart</h4>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={rateData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="detailGradient" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="hsl(40 90% 50%)" stopOpacity={0.3} />
                    <stop offset="80%" stopColor="hsl(40 90% 50%)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="hsl(0 84% 50%)" stopOpacity={0.5} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 6% 15%)" />
                <XAxis dataKey="utilization" tickFormatter={v => `${v}%`} stroke="hsl(240 5% 55%)" fontSize={11} />
                <YAxis tickFormatter={v => `${v}%`} stroke="hsl(240 5% 55%)" fontSize={11} />
                <Tooltip
                  contentStyle={{ background: "hsl(240 10% 9%)", border: "1px solid hsl(240 6% 15%)", borderRadius: "8px", color: "hsl(0 0% 95%)" }}
                  formatter={(value: number) => [`${value}%`, "Borrow Rate"]}
                  labelFormatter={(label) => `Utilization: ${label}%`}
                />
                <Area type="monotone" dataKey="rate" stroke="hsl(40 90% 50%)" fill="url(#detailGradient)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Markets() {
  const { data: markets, isLoading } = useMarkets();
  const [actionDialog, setActionDialog] = useState<{ market: Market; type: "supply" | "borrow" } | null>(null);
  const [detailMarket, setDetailMarket] = useState<Market | null>(null);

  return (
    <div className="space-y-6" data-testid="markets-page">
      <div>
        <h1 className="text-2xl font-bold">Markets</h1>
        <p className="text-muted-foreground text-sm mt-1">Supply assets to earn interest or borrow against your collateral</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i}><CardContent className="p-6"><Skeleton className="h-48 w-full" /></CardContent></Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {markets?.map(market => (
            <Card key={market.id} className="hover:border-primary/30 transition-colors" data-testid={`market-card-${market.symbol}`}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary">
                      {market.symbol.slice(0, 2)}
                    </div>
                    <div>
                      <button
                        className="font-semibold text-left hover:text-primary transition-colors"
                        onClick={() => setDetailMarket(market)}
                        data-testid={`market-detail-${market.symbol}`}
                      >
                        {market.symbol}
                      </button>
                      <div className="text-xs text-muted-foreground">{market.name}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">${formatNumber(market.price)}</div>
                  </div>
                </div>

                <div className="space-y-3 mb-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total Supply</span>
                    <span>{formatUsd(market.totalSupply * market.price)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total Borrow</span>
                    <span>{formatUsd(market.totalBorrow * market.price)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Supply APY</span>
                    <span className="text-emerald-400 font-medium">{market.supplyApy.toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Borrow APY</span>
                    <span className="text-amber-400 font-medium">{market.borrowApy.toFixed(1)}%</span>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-muted-foreground">Utilization</span>
                      <span>{market.utilization.toFixed(1)}%</span>
                    </div>
                    <Progress value={market.utilization} className="h-1.5" />
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={() => setActionDialog({ market, type: "supply" })}
                    data-testid={`supply-${market.symbol}`}
                  >
                    <ArrowUpRight className="h-4 w-4 mr-1" /> Supply
                  </Button>
                  <Button
                    className="flex-1"
                    variant="default"
                    onClick={() => setActionDialog({ market, type: "borrow" })}
                    data-testid={`borrow-${market.symbol}`}
                  >
                    <ArrowDownRight className="h-4 w-4 mr-1" /> Borrow
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {actionDialog && (
        <ActionDialog
          market={actionDialog.market}
          type={actionDialog.type}
          open={true}
          onClose={() => setActionDialog(null)}
        />
      )}

      {detailMarket && (
        <MarketDetailDialog
          market={detailMarket}
          open={true}
          onClose={() => setDetailMarket(null)}
        />
      )}
    </div>
  );
}

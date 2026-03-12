import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Shield, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { useMarkets, usePositions, useDeletePosition, useToggleCollateral, formatUsd, formatNumber } from "@/lib/hooks";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useOnChainData";
import { simulateWithdraw, simulateRepay, sendSimulatedTx, toTokenAmount, TOKEN_ADDRESS_MAP } from "@/lib/opnet";

export default function Portfolio() {
  const { data: markets, isLoading: marketsLoading } = useMarkets();
  const { data: positions, isLoading: positionsLoading } = usePositions();
  const deletePosition = useDeletePosition();
  const toggleCollateral = useToggleCollateral();
  const { toast } = useToast();
  const { isConnected, address, provider, network, walletAddress } = useWallet();
  const [txPending, setTxPending] = useState(false);

  const isLoading = marketsLoading || positionsLoading;

  const getMarket = (marketId: number) => markets?.find(m => m.id === marketId);

  const supplyPositions = positions?.filter(p => p.type === "supply") ?? [];
  const borrowPositions = positions?.filter(p => p.type === "borrow") ?? [];

  const totalSupplyValue = supplyPositions.reduce((s, p) => s + p.valueUsd, 0);
  const totalBorrowValue = borrowPositions.reduce((s, p) => s + p.valueUsd, 0);
  const collateralValue = supplyPositions.filter(p => p.isCollateral).reduce((s, p) => s + p.valueUsd, 0);
  const healthFactor = totalBorrowValue > 0 ? (collateralValue * 0.8) / totalBorrowValue : 99;
  const displayHF = Math.min(healthFactor, 99);

  const hfColor = healthFactor > 1.5 ? "text-emerald-400" : healthFactor > 1.0 ? "text-amber-400" : "text-red-400";
  const hfBg = healthFactor > 1.5 ? "bg-emerald-400/10 border-emerald-400/30" : healthFactor > 1.0 ? "bg-amber-400/10 border-amber-400/30" : "bg-red-400/10 border-red-400/30";

  const handleWithdraw = async (id: number, symbol: string, amount: number) => {
    if (isConnected && provider && network && address && walletAddress) {
      setTxPending(true);
      try {
        const tokenAddr = TOKEN_ADDRESS_MAP[symbol];
        if (tokenAddr) {
          const rawAmount = toTokenAmount(amount, 18);
          const simulation = await simulateWithdraw(tokenAddr, rawAmount, provider, network, address);
          if (simulation) {
            const receipt = await sendSimulatedTx(simulation, { network, walletAddress });
            toast({ title: `Withdrew ${symbol}`, description: `TX: ${receipt.transactionId}` });
            return;
          }
          toast({ title: "On-chain contracts not yet deployed", description: "Using mock backend for demo." });
        }
      } catch (err) {
        console.error("[portfolio] on-chain withdraw failed:", err);
        toast({ title: "On-chain transaction failed", description: "Falling back to mock backend.", variant: "destructive" });
      } finally {
        setTxPending(false);
      }
    }

    try {
      await deletePosition.mutateAsync(id);
      toast({ title: `Withdrew ${symbol}`, description: "Position closed successfully" });
    } catch {
      toast({ title: "Withdrawal failed", variant: "destructive" });
    }
  };

  const handleRepay = async (id: number, symbol: string, amount: number) => {
    if (isConnected && provider && network && address && walletAddress) {
      setTxPending(true);
      try {
        const tokenAddr = TOKEN_ADDRESS_MAP[symbol];
        if (tokenAddr) {
          const rawAmount = toTokenAmount(amount, 18);
          const simulation = await simulateRepay(tokenAddr, rawAmount, provider, network, address);
          if (simulation) {
            const receipt = await sendSimulatedTx(simulation, { network, walletAddress });
            toast({ title: `Repaid ${symbol}`, description: `TX: ${receipt.transactionId}` });
            return;
          }
          toast({ title: "On-chain contracts not yet deployed", description: "Using mock backend for demo." });
        }
      } catch (err) {
        console.error("[portfolio] on-chain repay failed:", err);
        toast({ title: "On-chain transaction failed", description: "Falling back to mock backend.", variant: "destructive" });
      } finally {
        setTxPending(false);
      }
    }

    try {
      await deletePosition.mutateAsync(id);
      toast({ title: `Repaid ${symbol}`, description: "Debt repaid successfully" });
    } catch {
      toast({ title: "Repayment failed", variant: "destructive" });
    }
  };

  const handleToggleCollateral = async (id: number, current: boolean) => {
    try {
      await toggleCollateral.mutateAsync({ id, isCollateral: !current });
      toast({ title: current ? "Collateral disabled" : "Collateral enabled" });
    } catch {
      toast({ title: "Failed to update collateral", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6" data-testid="portfolio-page">
      <h1 className="text-2xl font-bold">Portfolio</h1>

      {/* Health Factor Card */}
      <Card className={`border ${hfBg}`} data-testid="health-factor-card">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Shield className={`h-10 w-10 ${hfColor}`} />
              <div>
                <div className="text-sm text-muted-foreground">Health Factor</div>
                <div className={`text-4xl font-bold ${hfColor}`} data-testid="health-factor-value">
                  {displayHF.toFixed(2)}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-6 text-center">
              <div>
                <div className="text-sm text-muted-foreground">Collateral Value</div>
                <div className="text-lg font-semibold">{formatUsd(collateralValue)}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Total Supplied</div>
                <div className="text-lg font-semibold text-emerald-400">{formatUsd(totalSupplyValue)}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Total Borrowed</div>
                <div className="text-lg font-semibold text-amber-400">{formatUsd(totalBorrowValue)}</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Supply Positions */}
      <Card data-testid="supply-positions">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowUpRight className="h-4 w-4 text-emerald-400" />
            Supply Positions
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : supplyPositions.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">No supply positions yet</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Asset</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead className="text-right">Value (USD)</TableHead>
                    <TableHead className="text-right">APY</TableHead>
                    <TableHead className="text-right">mToken Balance</TableHead>
                    <TableHead className="text-center">Collateral</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {supplyPositions.map(pos => {
                    const market = getMarket(pos.marketId);
                    return (
                      <TableRow key={pos.id} data-testid={`supply-pos-${pos.id}`}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
                              {market?.symbol.slice(0, 2) ?? "??"}
                            </div>
                            <span className="font-medium">{market?.symbol ?? "Unknown"}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{formatNumber(pos.amount)}</TableCell>
                        <TableCell className="text-right">{formatUsd(pos.valueUsd)}</TableCell>
                        <TableCell className="text-right text-emerald-400">{pos.apy.toFixed(2)}%</TableCell>
                        <TableCell className="text-right">{formatNumber(pos.amount * 0.98)} m{market?.symbol ?? ""}</TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={pos.isCollateral}
                            onCheckedChange={() => handleToggleCollateral(pos.id, pos.isCollateral)}
                            data-testid={`collateral-toggle-${pos.id}`}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleWithdraw(pos.id, market?.symbol ?? "", pos.amount)}
                            disabled={deletePosition.isPending || txPending}
                            data-testid={`withdraw-${pos.id}`}
                          >
                            Withdraw
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Borrow Positions */}
      <Card data-testid="borrow-positions">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowDownRight className="h-4 w-4 text-amber-400" />
            Borrow Positions
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : borrowPositions.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">No borrow positions yet</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Asset</TableHead>
                    <TableHead className="text-right">Debt</TableHead>
                    <TableHead className="text-right">Value (USD)</TableHead>
                    <TableHead className="text-right">APY</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {borrowPositions.map(pos => {
                    const market = getMarket(pos.marketId);
                    return (
                      <TableRow key={pos.id} data-testid={`borrow-pos-${pos.id}`}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-amber-400/20 flex items-center justify-center text-xs font-bold text-amber-400">
                              {market?.symbol.slice(0, 2) ?? "??"}
                            </div>
                            <span className="font-medium">{market?.symbol ?? "Unknown"}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{formatNumber(pos.amount)}</TableCell>
                        <TableCell className="text-right">{formatUsd(pos.valueUsd)}</TableCell>
                        <TableCell className="text-right text-amber-400">{pos.apy.toFixed(2)}%</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleRepay(pos.id, market?.symbol ?? "", pos.amount)}
                            disabled={deletePosition.isPending || txPending}
                            data-testid={`repay-${pos.id}`}
                          >
                            Repay
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

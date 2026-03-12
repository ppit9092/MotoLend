import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { Coins, Vote, TrendingUp, Award } from "lucide-react";
import { useStaking, useProposals, useVoteProposal, formatUsd, formatNumber, formatCompact } from "@/lib/hooks";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useOnChainData";
import { simulateStake, simulateUnstake, sendSimulatedTx, toTokenAmount, CONTRACT_ADDRESSES } from "@/lib/opnet";

const tokenDistribution = [
  { name: "Community Mining", value: 40, color: "hsl(40, 90%, 50%)" },
  { name: "Team (2yr vest)", value: 20, color: "hsl(180, 70%, 40%)" },
  { name: "Treasury", value: 15, color: "hsl(270, 60%, 55%)" },
  { name: "Liquidity Incentives", value: 15, color: "hsl(210, 70%, 50%)" },
  { name: "Early Investors", value: 10, color: "hsl(25, 90%, 55%)" },
];

export default function Staking() {
  const { data: staking, isLoading: stakingLoading } = useStaking();
  const { data: proposals, isLoading: proposalsLoading } = useProposals();
  const voteProposal = useVoteProposal();
  const { toast } = useToast();
  const { isConnected, address, provider, network, walletAddress } = useWallet();
  const [txPending, setTxPending] = useState(false);

  const lendStaking = staking?.find(s => s.token === "LEND");
  const motoStaking = staking?.find(s => s.token === "MOTO");

  const handleStake = async (token: "LEND" | "MOTO", amount: number) => {
    const stakingAddr = token === "LEND" ? CONTRACT_ADDRESSES.LEND_STAKING : CONTRACT_ADDRESSES.MOTO_STAKING;

    if (isConnected && provider && network && address && walletAddress) {
      setTxPending(true);
      try {
        const rawAmount = toTokenAmount(amount, 18);
        const simulation = await simulateStake(stakingAddr, rawAmount, provider, network, address);
        if (simulation) {
          const receipt = await sendSimulatedTx(simulation, { network, walletAddress });
          toast({ title: `Staked ${amount} ${token}`, description: `TX: ${receipt.transactionId}` });
          return;
        }
        toast({ title: "On-chain contracts not yet deployed", description: "Staking will be available after mainnet launch." });
      } catch (err) {
        console.error("[staking] on-chain stake failed:", err);
        toast({ title: "On-chain transaction failed", variant: "destructive" });
      } finally {
        setTxPending(false);
      }
    } else {
      toast({ title: "Connect wallet to stake", description: "Connect your OP_WALLET to stake tokens on-chain." });
    }
  };

  const handleUnstake = async (token: "LEND" | "MOTO", amount: number) => {
    const stakingAddr = token === "LEND" ? CONTRACT_ADDRESSES.LEND_STAKING : CONTRACT_ADDRESSES.MOTO_STAKING;

    if (isConnected && provider && network && address && walletAddress) {
      setTxPending(true);
      try {
        const rawAmount = toTokenAmount(amount, 18);
        const simulation = await simulateUnstake(stakingAddr, rawAmount, provider, network, address);
        if (simulation) {
          const receipt = await sendSimulatedTx(simulation, { network, walletAddress });
          toast({ title: `Unstaked ${amount} ${token}`, description: `TX: ${receipt.transactionId}` });
          return;
        }
        toast({ title: "On-chain contracts not yet deployed", description: "Unstaking will be available after mainnet launch." });
      } catch (err) {
        console.error("[staking] on-chain unstake failed:", err);
        toast({ title: "On-chain transaction failed", variant: "destructive" });
      } finally {
        setTxPending(false);
      }
    } else {
      toast({ title: "Connect wallet to unstake", description: "Connect your OP_WALLET to unstake tokens on-chain." });
    }
  };

  const handleClaim = async (token: "LEND" | "MOTO") => {
    if (isConnected) {
      toast({ title: "On-chain contracts not yet deployed", description: "Claiming rewards will be available after mainnet launch." });
    } else {
      toast({ title: "Connect wallet to claim", description: "Connect your OP_WALLET to claim rewards." });
    }
  };

  const handleVote = async (id: number, vote: "for" | "against") => {
    try {
      await voteProposal.mutateAsync({ id, vote });
      toast({ title: `Vote recorded: ${vote}` });
    } catch {
      toast({ title: "Vote failed", variant: "destructive" });
    }
  };

  const statusColors: Record<string, string> = {
    active: "bg-emerald-400/10 text-emerald-400 border-emerald-400/30",
    passed: "bg-blue-400/10 text-blue-400 border-blue-400/30",
    rejected: "bg-red-400/10 text-red-400 border-red-400/30",
  };

  return (
    <div className="space-y-6" data-testid="staking-page">
      <div>
        <h1 className="text-2xl font-bold">Staking & Governance</h1>
        <p className="text-muted-foreground text-sm mt-1">Stake tokens to earn rewards and participate in governance</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEND Staking Card */}
        <Card data-testid="lend-staking-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Coins className="h-5 w-5 text-primary" />
              LEND Staking
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stakingLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <div className="space-y-4">
                <div className="text-center p-4 bg-muted/30 rounded-lg">
                  <div className="text-sm text-muted-foreground mb-1">Your Staked Amount</div>
                  <div className="text-3xl font-bold text-primary">{formatNumber(lendStaking?.stakedAmount ?? 0, 0)} LEND</div>
                  <div className="text-sm text-muted-foreground mt-1">{formatUsd((lendStaking?.stakedAmount ?? 0) * 0.42)}</div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/30 rounded-lg p-3">
                    <div className="text-xs text-muted-foreground">APR</div>
                    <div className="text-lg font-bold text-emerald-400">{lendStaking?.apr.toFixed(1)}%</div>
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3">
                    <div className="text-xs text-muted-foreground">Rewards Earned</div>
                    <div className="text-lg font-bold">{formatNumber(lendStaking?.rewardsEarned ?? 0, 0)} LEND</div>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground text-center">
                  Total Staked: {formatCompact(lendStaking?.totalStaked ?? 0)} LEND
                </div>
                <div className="flex gap-2">
                  <Button
                    className="flex-1 bg-primary hover:bg-primary/90"
                    onClick={() => handleStake("LEND", lendStaking?.stakedAmount ?? 1000)}
                    disabled={txPending}
                    data-testid="stake-lend-btn"
                  >
                    Stake LEND
                  </Button>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => handleUnstake("LEND", lendStaking?.stakedAmount ?? 0)}
                    disabled={txPending}
                    data-testid="unstake-lend-btn"
                  >
                    Unstake
                  </Button>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => handleClaim("LEND")}
                  disabled={txPending}
                  data-testid="claim-lend-rewards-btn"
                >
                  <Award className="h-4 w-4 mr-2" />
                  Claim Rewards ({formatNumber(lendStaking?.rewardsEarned ?? 0, 0)} LEND)
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* MOTO Integration Card */}
        <Card data-testid="moto-staking-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-5 w-5 text-accent" />
              MOTO Staking
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stakingLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <div className="space-y-4">
                <div className="text-center p-4 bg-muted/30 rounded-lg">
                  <div className="text-sm text-muted-foreground mb-1">Your Staked Amount</div>
                  <div className="text-3xl font-bold text-accent">{formatNumber(motoStaking?.stakedAmount ?? 0, 0)} MOTO</div>
                  <div className="text-sm text-muted-foreground mt-1">{formatUsd((motoStaking?.stakedAmount ?? 0) * 0.42)}</div>
                </div>
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 text-sm text-center">
                  MOTO stakers get <span className="text-primary font-semibold">reduced borrowing rates</span> on all markets
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/30 rounded-lg p-3">
                    <div className="text-xs text-muted-foreground">APR</div>
                    <div className="text-lg font-bold text-emerald-400">{motoStaking?.apr.toFixed(1)}%</div>
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3">
                    <div className="text-xs text-muted-foreground">Rewards Earned</div>
                    <div className="text-lg font-bold">{formatNumber(motoStaking?.rewardsEarned ?? 0, 0)} MOTO</div>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground text-center">
                  Total Staked: {formatCompact(motoStaking?.totalStaked ?? 0)} MOTO
                </div>
                <div className="flex gap-2">
                  <Button
                    className="flex-1 bg-accent hover:bg-accent/90 text-accent-foreground"
                    onClick={() => handleStake("MOTO", motoStaking?.stakedAmount ?? 1000)}
                    disabled={txPending}
                    data-testid="stake-moto-btn"
                  >
                    Stake MOTO
                  </Button>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => handleUnstake("MOTO", motoStaking?.stakedAmount ?? 0)}
                    disabled={txPending}
                    data-testid="unstake-moto-btn"
                  >
                    Unstake
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Governance Proposals */}
        <Card className="lg:col-span-2" data-testid="governance-proposals">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Vote className="h-5 w-5" />
              Governance Proposals
            </CardTitle>
          </CardHeader>
          <CardContent>
            {proposalsLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <div className="space-y-4">
                {proposals?.map(proposal => {
                  const totalVotes = proposal.votesFor + proposal.votesAgainst;
                  const forPct = totalVotes > 0 ? (proposal.votesFor / totalVotes) * 100 : 0;
                  return (
                    <div key={proposal.id} className="border border-border rounded-lg p-4" data-testid={`proposal-${proposal.id}`}>
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-sm">{proposal.title}</h3>
                            <Badge variant="outline" className={statusColors[proposal.status] ?? ""}>
                              {proposal.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">{proposal.description}</p>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                          <span>For: {formatCompact(proposal.votesFor)} ({forPct.toFixed(1)}%)</span>
                          <span>Against: {formatCompact(proposal.votesAgainst)} ({(100 - forPct).toFixed(1)}%)</span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden flex">
                          <div className="bg-emerald-400 h-full transition-all" style={{ width: `${forPct}%` }} />
                          <div className="bg-red-400 h-full transition-all" style={{ width: `${100 - forPct}%` }} />
                        </div>
                      </div>

                      {proposal.status === "active" && (
                        <div className="flex gap-2 mt-3">
                          <Button
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={() => handleVote(proposal.id, "for")}
                            disabled={voteProposal.isPending}
                            data-testid={`vote-for-${proposal.id}`}
                          >
                            Vote For
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleVote(proposal.id, "against")}
                            disabled={voteProposal.isPending}
                            data-testid={`vote-against-${proposal.id}`}
                          >
                            Vote Against
                          </Button>
                          <div className="flex-1" />
                          <span className="text-xs text-muted-foreground self-center">
                            Ends: {new Date(proposal.endDate).toLocaleDateString()}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Token Distribution Chart */}
        <Card data-testid="token-distribution">
          <CardHeader>
            <CardTitle className="text-base">LEND Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={tokenDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {tokenDistribution.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ background: "hsl(240 10% 9%)", border: "1px solid hsl(240 6% 15%)", borderRadius: "8px", color: "hsl(0 0% 95%)" }}
                  formatter={(value: number) => [`${value}%`, ""]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 mt-2">
              {tokenDistribution.map((item, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <div className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="text-muted-foreground">{item.name}</span>
                  <span className="ml-auto font-medium">{item.value}%</span>
                </div>
              ))}
            </div>
            <div className="text-center mt-4 text-xs text-muted-foreground">
              Total Supply: 100,000,000 LEND
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

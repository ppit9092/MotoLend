import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "./queryClient";
import type { Market, UserPosition, Activity, StakingInfo, Proposal } from "@shared/schema";

export function useMarkets() {
  return useQuery<Market[]>({ queryKey: ["/api/markets"] });
}

export function useMarket(id: number) {
  return useQuery<Market>({ queryKey: ["/api/markets", String(id)] });
}

export function usePositions() {
  return useQuery<UserPosition[]>({ queryKey: ["/api/positions"] });
}

export function useActivities() {
  return useQuery<Activity[]>({ queryKey: ["/api/activities"] });
}

export function useStaking() {
  return useQuery<StakingInfo[]>({ queryKey: ["/api/staking"] });
}

export function useProposals() {
  return useQuery<Proposal[]>({ queryKey: ["/api/proposals"] });
}

export function useStats() {
  return useQuery<{ tvl: number; totalSupplied: number; totalBorrowed: number; lendPrice: number }>({
    queryKey: ["/api/stats"],
  });
}

export function useCreatePosition() {
  return useMutation({
    mutationFn: async (data: { marketId: number; type: string; amount: number; valueUsd: number; apy: number; isCollateral?: boolean }) => {
      const res = await apiRequest("POST", "/api/positions", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/positions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
    },
  });
}

export function useDeletePosition() {
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/positions/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/positions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
    },
  });
}

export function useToggleCollateral() {
  return useMutation({
    mutationFn: async ({ id, isCollateral }: { id: number; isCollateral: boolean }) => {
      const res = await apiRequest("PATCH", `/api/positions/${id}/collateral`, { isCollateral });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/positions"] });
    },
  });
}

export function useVoteProposal() {
  return useMutation({
    mutationFn: async ({ id, vote }: { id: number; vote: "for" | "against" }) => {
      const res = await apiRequest("POST", `/api/proposals/${id}/vote`, { vote });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proposals"] });
    },
  });
}

export function formatUsd(value: number): string {
  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `$${value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  }
  return `$${value.toFixed(2)}`;
}

export function formatNumber(value: number, decimals = 2): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function formatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toFixed(2);
}

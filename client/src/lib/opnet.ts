/**
 * OP_NET Contract Interaction Layer
 *
 * Provides helpers for interacting with MotoLend smart contracts on OP_NET.
 * All contract addresses are placeholders (pre-mainnet) — replace with real
 * addresses once deployed.
 */

import { getContract, type IOP20Contract, OP_20_ABI } from "opnet";
import type { AbstractRpcProvider } from "opnet";
import type { Address } from "@btc-vision/transaction";
import type { Network } from "@btc-vision/bitcoin";

// ---------------------------------------------------------------------------
// Placeholder contract addresses (pre-mainnet — replace when deployed)
// ---------------------------------------------------------------------------
export const CONTRACT_ADDRESSES = {
  // MotoLend core contracts
  LENDING_POOL: "bc1q_motolend_lending_pool_placeholder",
  PRICE_ORACLE: "bc1q_motolend_price_oracle_placeholder",

  // Token addresses
  WBTC: "bc1q_wbtc_token_placeholder",
  MOTO: "bc1q_moto_token_placeholder",
  USDT: "bc1q_usdt_token_placeholder",
  PILL: "bc1q_pill_token_placeholder",
  OTIS: "bc1q_otis_token_placeholder",
  LEND: "bc1q_lend_token_placeholder",

  // MotoSwap contracts (for liquidations & price feeds)
  MOTOSWAP_ROUTER: "bc1q_motoswap_router_placeholder",
  MOTOSWAP_FACTORY: "bc1q_motoswap_factory_placeholder",

  // Staking
  LEND_STAKING: "bc1q_lend_staking_placeholder",
  MOTO_STAKING: "bc1q_moto_staking_placeholder",
} as const;

// Map market symbols to their token contract addresses
export const TOKEN_ADDRESS_MAP: Record<string, string> = {
  WBTC: CONTRACT_ADDRESSES.WBTC,
  MOTO: CONTRACT_ADDRESSES.MOTO,
  USDT: CONTRACT_ADDRESSES.USDT,
  PILL: CONTRACT_ADDRESSES.PILL,
  OTIS: CONTRACT_ADDRESSES.OTIS,
  LEND: CONTRACT_ADDRESSES.LEND,
};

// ---------------------------------------------------------------------------
// Contract instance helpers
// ---------------------------------------------------------------------------

/** Get an OP20 token contract instance for reading balances, allowances, etc. */
export function getTokenContract(
  tokenAddress: string,
  provider: AbstractRpcProvider,
  network: Network,
  sender?: Address,
) {
  return getContract<IOP20Contract>(
    tokenAddress,
    OP_20_ABI,
    provider,
    network,
    sender,
  );
}

// ---------------------------------------------------------------------------
// On-chain read helpers
// ---------------------------------------------------------------------------

/** Read OP20 token balance for a given address. Returns raw bigint. */
export async function readTokenBalance(
  tokenAddress: string,
  ownerAddress: Address,
  provider: AbstractRpcProvider,
  network: Network,
): Promise<bigint> {
  try {
    const token = getTokenContract(tokenAddress, provider, network);
    const result = await token.balanceOf(ownerAddress);
    // balanceOf returns { properties: { balance: bigint } } or similar
    return (result as any)?.properties?.balance ?? 0n;
  } catch (err) {
    console.warn("[opnet] readTokenBalance failed:", err);
    return 0n;
  }
}

/** Read token decimals */
export async function readTokenDecimals(
  tokenAddress: string,
  provider: AbstractRpcProvider,
  network: Network,
): Promise<number> {
  try {
    const token = getTokenContract(tokenAddress, provider, network);
    const result = await token.decimals();
    return Number((result as any)?.properties?.decimals ?? 18);
  } catch (err) {
    console.warn("[opnet] readTokenDecimals failed:", err);
    return 18;
  }
}

// ---------------------------------------------------------------------------
// Transaction simulation + send helpers
// ---------------------------------------------------------------------------

export interface SendTxOptions {
  network: Network;
  walletAddress: string; // BTC refund address
}

/**
 * Simulate a supply transaction to the lending pool.
 * In production, this calls the LendingPool contract's supply() method.
 * Currently returns null since contracts are not yet deployed.
 */
export async function simulateSupply(
  _tokenAddress: string,
  _amount: bigint,
  _provider: AbstractRpcProvider,
  _network: Network,
  _sender?: Address,
) {
  // TODO: When LendingPool contract is deployed, implement:
  // const pool = getContract(CONTRACT_ADDRESSES.LENDING_POOL, LENDING_POOL_ABI, provider, network, sender);
  // return await pool.supply(tokenAddress, amount);
  console.log("[opnet] simulateSupply: contracts not yet deployed");
  return null;
}

/**
 * Simulate a borrow transaction from the lending pool.
 */
export async function simulateBorrow(
  _tokenAddress: string,
  _amount: bigint,
  _provider: AbstractRpcProvider,
  _network: Network,
  _sender?: Address,
) {
  // TODO: When LendingPool contract is deployed, implement:
  // const pool = getContract(CONTRACT_ADDRESSES.LENDING_POOL, LENDING_POOL_ABI, provider, network, sender);
  // return await pool.borrow(tokenAddress, amount);
  console.log("[opnet] simulateBorrow: contracts not yet deployed");
  return null;
}

/**
 * Simulate a repay transaction.
 */
export async function simulateRepay(
  _tokenAddress: string,
  _amount: bigint,
  _provider: AbstractRpcProvider,
  _network: Network,
  _sender?: Address,
) {
  // TODO: implement with deployed contract
  console.log("[opnet] simulateRepay: contracts not yet deployed");
  return null;
}

/**
 * Simulate a withdraw transaction.
 */
export async function simulateWithdraw(
  _tokenAddress: string,
  _amount: bigint,
  _provider: AbstractRpcProvider,
  _network: Network,
  _sender?: Address,
) {
  // TODO: implement with deployed contract
  console.log("[opnet] simulateWithdraw: contracts not yet deployed");
  return null;
}

/**
 * Simulate a stake transaction.
 */
export async function simulateStake(
  _stakingContract: string,
  _amount: bigint,
  _provider: AbstractRpcProvider,
  _network: Network,
  _sender?: Address,
) {
  // TODO: implement with deployed contract
  console.log("[opnet] simulateStake: contracts not yet deployed");
  return null;
}

/**
 * Simulate an unstake transaction.
 */
export async function simulateUnstake(
  _stakingContract: string,
  _amount: bigint,
  _provider: AbstractRpcProvider,
  _network: Network,
  _sender?: Address,
) {
  // TODO: implement with deployed contract
  console.log("[opnet] simulateUnstake: contracts not yet deployed");
  return null;
}

/**
 * Send a simulated transaction via the wallet.
 * The simulation object from any contract call has a sendTransaction method.
 */
export async function sendSimulatedTx(
  simulation: any,
  options: SendTxOptions,
) {
  if (!simulation?.sendTransaction) {
    throw new Error("No valid simulation to send");
  }

  const receipt = await simulation.sendTransaction({
    signer: null, // wallet extension signs
    maximumAllowedSatToSpend: 100_000n,
    network: options.network,
    refundTo: options.walletAddress,
  });

  if (!receipt?.transactionId) {
    throw new Error("Transaction failed — no transaction ID returned");
  }

  return receipt;
}

// ---------------------------------------------------------------------------
// Formatting helpers for on-chain bigint values
// ---------------------------------------------------------------------------

/** Convert a raw bigint token amount to a human-readable number */
export function fromTokenAmount(raw: bigint, decimals: number): number {
  const divisor = 10n ** BigInt(decimals);
  const whole = raw / divisor;
  const fraction = raw % divisor;
  return Number(whole) + Number(fraction) / Number(divisor);
}

/** Convert a human-readable number to raw bigint token amount */
export function toTokenAmount(amount: number, decimals: number): bigint {
  const multiplier = 10 ** decimals;
  return BigInt(Math.floor(amount * multiplier));
}

import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import {
  LayoutDashboard,
  Store,
  Wallet,
  Coins,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PerplexityAttribution } from "@/components/PerplexityAttribution";
import { cn } from "@/lib/utils";
import { useWallet } from "@/hooks/useOnChainData";

const navItems = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/markets", label: "Markets", icon: Store },
  { path: "/portfolio", label: "Portfolio", icon: Wallet },
  { path: "/staking", label: "Staking", icon: Coins },
];

function MotoLendLogo({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2 px-2">
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="16" cy="16" r="14" fill="hsl(40 90% 50%)" />
        <path d="M10 22V10l6 8 6-8v12" stroke="hsl(240 10% 4%)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!collapsed && (
        <span className="text-lg font-bold tracking-tight">
          <span className="text-primary">Moto</span>
          <span className="text-foreground">Lend</span>
        </span>
      )}
    </div>
  );
}

function truncateAddress(addr: string): string {
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 8)}...${addr.slice(-6)}`;
}

function WalletButton() {
  const { isConnected, walletAddress, walletBalance, connecting, isDetecting, walletDetected, error, openConnectModal, disconnect } = useWallet();

  if (isDetecting) {
    return (
      <Button className="bg-primary text-primary-foreground font-semibold" disabled data-testid="connect-wallet">
        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
        Detecting Wallet...
      </Button>
    );
  }

  if (connecting) {
    return (
      <Button className="bg-primary text-primary-foreground font-semibold" disabled data-testid="connect-wallet">
        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
        Connecting...
      </Button>
    );
  }

  if (isConnected && walletAddress) {
    const btcBalance = walletBalance?.total != null
      ? (walletBalance.total / 1e8).toFixed(4)
      : "—";

    return (
      <div className="flex items-center gap-2" data-testid="wallet-connected">
        <div className="hidden sm:flex items-center gap-2 text-sm bg-muted/50 rounded-lg px-3 py-1.5">
          <span className="text-primary font-medium">{btcBalance} BTC</span>
          <span className="text-muted-foreground">|</span>
          <span className="text-foreground font-mono text-xs">{truncateAddress(walletAddress)}</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => disconnect()}
          className="text-muted-foreground hover:text-destructive"
          data-testid="disconnect-wallet"
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {error && (
        <span className="text-xs text-destructive hidden sm:block max-w-[200px] truncate" title={error}>{error}</span>
      )}
      <Button
        className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
        onClick={() => openConnectModal()}
        data-testid="connect-wallet"
      >
        {walletDetected ? "Connect Wallet" : "Install OP_WALLET"}
      </Button>
    </div>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hashLocation] = useHashLocation();

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setMobileOpen(false)}
          data-testid="mobile-overlay"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed md:static z-50 h-full flex flex-col border-r border-border bg-sidebar transition-all duration-200",
          collapsed ? "w-16" : "w-56",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
        data-testid="sidebar"
      >
        <div className="flex items-center justify-between h-14 px-3 border-b border-border">
          <MotoLendLogo collapsed={collapsed} />
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:flex h-7 w-7"
            onClick={() => setCollapsed(!collapsed)}
            data-testid="sidebar-toggle"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden h-7 w-7"
            onClick={() => setMobileOpen(false)}
            data-testid="mobile-close"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav className="flex-1 py-4 px-2 space-y-1">
          {navItems.map(({ path, label, icon: Icon }) => {
            const isActive = hashLocation === path || (path !== "/" && hashLocation.startsWith(path));
            return (
              <Link key={path} href={path}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                  onClick={() => setMobileOpen(false)}
                  data-testid={`nav-${label.toLowerCase()}`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {!collapsed && <span>{label}</span>}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="px-2 pb-2">
          {!collapsed && <PerplexityAttribution />}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-14 border-b border-border flex items-center justify-between px-4 bg-background shrink-0">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              data-testid="mobile-menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="md:hidden">
              <MotoLendLogo collapsed={false} />
            </div>
          </div>

          <WalletButton />
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}

import { getAddress } from "viem";
import { getSession } from "@/lib/session";
import Charts from "@/components/Charts";
import AppHeader from "@/components/AppHeader";
import WalletMenu from "@/components/WalletMenu";
import WalletSync from "@/components/WalletSync";

export const runtime = "edge";

export default async function ChartsPage() {
  const session = await getSession();

  return (
    <>
      {session ? <WalletSync address={getAddress(session.address)} /> : null}
      <AppHeader active="charts">
        {session ? <WalletMenu address={getAddress(session.address)} /> : null}
      </AppHeader>
      <Charts />
    </>
  );
}

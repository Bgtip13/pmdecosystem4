import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import DesktopShell from "../components/desktop/DesktopShell";
import CrmDaftar from "../components/CrmDaftar";

export default function Screen() {
  const viewer = useQuery(api.users.viewer) as any;
  return <DesktopShell active="spk" title="Lost Order"><CrmDaftar mode="spk" bisaIsi={viewer?.role !== "ppic"} isSuper={false} /></DesktopShell>;
}

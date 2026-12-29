import DesktopShell from "../components/desktop/DesktopShell";
import CrmDaftar from "../components/CrmDaftar";

export default function Screen() {
  return <DesktopShell active="spk" title="SPK Orderan"><CrmDaftar mode="spk" bisaIsi isSuper={false} /></DesktopShell>;
}

import DesktopShell from "../components/desktop/DesktopShell";
import CrmRekap from "../components/CrmRekap";

export default function Screen() {
  return <DesktopShell active="spk" title="SPK Orderan"><CrmRekap tab="cek" bisaIsi isSuper={false} /></DesktopShell>;
}

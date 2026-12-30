import DesktopShell from "../components/desktop/DesktopShell";
import CrmDaftar from "../components/CrmDaftar";

export default function Screen() {
  return <DesktopShell active="spk" title="Lost Order"><CrmDaftar mode="spk" bisaIsi isSuper={false} /></DesktopShell>;
}

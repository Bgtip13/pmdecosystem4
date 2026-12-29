import DesktopShell from "../components/desktop/DesktopShell";
import CrmOrder from "../components/CrmOrder";

export default function Screen() {
  return <DesktopShell active="spk" title="CRM Orderan"><CrmOrder gulirKe={(node) => node?.scrollIntoView?.({ behavior: "smooth", block: "center" })} /></DesktopShell>;
}

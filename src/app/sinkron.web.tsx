import DesktopShell from "../components/desktop/DesktopShell";
import SinkronData from "../components/SinkronData";

export default function SinkronWeb() {
  return (
    <DesktopShell active="spv" title="Sinkronisasi Data" subtitle="Data hanya berubah saat Anda menekan Sinkron">
      <SinkronData />
    </DesktopShell>
  );
}

import DesktopShell from "../../components/desktop/DesktopShell";
import FuDapList from "../../components/FuDapList";

export default function FuTokoWeb() {
  return <DesktopShell active="toko-aktif" title="FU Toko" subtitle="Sudah / belum order bulan berjalan (DAP)"><FuDapList /></DesktopShell>;
}

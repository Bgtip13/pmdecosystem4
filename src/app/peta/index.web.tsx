import DesktopShell from "../../components/desktop/DesktopShell";
import PetaKunjungan from "../../components/PetaKunjungan";

export default function PetaWeb() {
  return <DesktopShell active="peta" title="Map Kunjungan" subtitle="Titik toko dan rute kunjungan"><PetaKunjungan /></DesktopShell>;
}

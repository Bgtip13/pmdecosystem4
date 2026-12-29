export default function PetaView({ html }: { html: string }) {
  return <iframe title="Peta kunjungan" srcDoc={html} style={{ border: 0, width: "100%", height: "100%" }} />;
}

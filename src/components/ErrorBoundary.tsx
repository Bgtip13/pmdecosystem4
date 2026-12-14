import { Component, type ReactNode } from "react";

// Penangkap error render: bila anak melempar error (mis. query Convex gagal), tampilkan `fallback`
// alih-alih membiarkan seluruh halaman menjadi layar putih.
export default class ErrorBoundary extends Component<
  { fallback: (message: string) => ReactNode; children?: ReactNode },
  { message: string | null }
> {
  state = { message: null as string | null };
  static getDerivedStateFromError(e: any) {
    const raw = String(e?.message ?? e ?? "");
    const m = raw.match(/Uncaught Error:\s*(.+?)(?:\n|$)/);
    return { message: (m?.[1] ?? raw) || "Terjadi kesalahan." };
  }
  componentDidCatch(e: any) {
    console.error("ErrorBoundary:", e);
  }
  render() {
    return this.state.message !== null ? this.props.fallback(this.state.message) : this.props.children;
  }
}

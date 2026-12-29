// Deklarasi tipe untuk impor berkas CSS (dipakai versi web).
declare module '*.module.css' {
  const classes: Record<string, string>;
  export default classes;
}
declare module '*.css';

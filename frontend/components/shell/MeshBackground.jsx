// Ambient gradient-mesh backdrop: matches the landing page theme.
export default function MeshBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="dot-background absolute inset-0 opacity-40" />
      <div
        className="absolute -left-40 -top-40 h-[560px] w-[560px] rounded-full"
        style={{
          background: "radial-gradient(circle, rgba(5, 150, 105, 0.16) 0%, transparent 70%)",
          filter: "blur(130px)",
        }}
      />
      <div
        className="absolute left-1/3 -top-24 h-[460px] w-[460px] rounded-full"
        style={{
          background: "radial-gradient(circle, rgba(20, 184, 166, 0.12) 0%, transparent 70%)",
          filter: "blur(130px)",
        }}
      />
      <div
        className="absolute -right-32 top-1/3 h-[420px] w-[420px] rounded-full"
        style={{
          background: "radial-gradient(circle, rgba(16, 185, 129, 0.1) 0%, transparent 70%)",
          filter: "blur(140px)",
        }}
      />
    </div>
  );
}

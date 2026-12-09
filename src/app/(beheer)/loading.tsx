export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Laden">
      <div className="mb-2 h-4 w-48 rounded bg-[#E4E6EA]" />
      <div className="mb-6 h-10 w-72 rounded-lg bg-[#E4E6EA]" />
      <div className="mb-5 grid grid-cols-2 gap-3.5 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-[86px] rounded-2xl bg-white" />)}
      </div>
      <div className="h-[420px] rounded-2xl bg-white" />
    </div>
  );
}

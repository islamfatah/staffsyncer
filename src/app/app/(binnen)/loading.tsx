export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Laden">
      <div className="h-[150px] bg-brand" />
      <div className="mx-4 -mt-14 h-[120px] rounded-[18px] bg-ink" />
      <div className="flex flex-col gap-2.5 px-4 pt-5">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-[64px] rounded-[14px] bg-white" />)}
      </div>
    </div>
  );
}

export function ReplyWindow({ copy, reply, error }) {
  if (!reply && !error) return null;

  return (
    <div className="pointer-events-auto mt-3 ml-3 w-[min(250px,calc(100vw-24px))] max-w-[calc(100vw-24px)] rounded-xl border border-[#d3dee6] bg-white p-3 shadow-sm max-[640px]:w-[calc(100vw-24px)]">
      {reply ? (
        <>
          <div className="text-xs text-[#3d4d58]">{copy.consultant}</div>
          <div className="mt-1 max-h-[30vh] overflow-y-auto text-sm leading-5">{reply}</div>
        </>
      ) : null}
      {error ? <p className="mt-1 text-xs text-[#3d4d58]">{error}</p> : null}
    </div>
  );
}

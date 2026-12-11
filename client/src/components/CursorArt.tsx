// Static artboard with two collaborator cursors. It shows what the product
// does on the sign-in screens, and is the only animated element in the app.
function Cursor({ color, name, className = '' }: { color: string; name: string; className?: string }) {
  return (
    <div className={`absolute ${className}`}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <path d="M3 2l15 7.5-6.5 1.8L8.8 18z" fill={color} stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <span
        className="ml-4 -mt-1 inline-block rounded-md px-2 py-0.5 text-xs font-semibold text-white"
        style={{ background: color }}
      >
        {name}
      </span>
    </div>
  );
}

export function CursorArt() {
  return (
    <div className="relative mx-auto aspect-[4/3] w-full max-w-md" aria-hidden="true">
      <div className="absolute inset-0 rounded-sm bg-white shadow-xl ring-1 ring-black/10">
        <div className="absolute left-[8%] top-[12%] w-[55%]">
          <p className="font-display text-3xl font-bold leading-[1.05] text-[#15181e]">Spring launch party</p>
          <p className="mt-2 text-xs text-[#5b6471]">Saturday 14 June, rooftop</p>
        </div>
        <div className="absolute bottom-[10%] left-[8%] h-[26%] w-[34%] rounded-full bg-[#2f54eb]" />
        <div className="absolute bottom-[10%] right-[10%] h-[40%] w-[38%] bg-[#ffd43b]" />
        {/* selection box another person is holding */}
        <div className="absolute bottom-[8%] right-[8%] h-[44%] w-[42%] border-2 border-[#d6336c]" />
      </div>
      <Cursor color="#d6336c" name="Priya" className="bottom-[34%] right-[16%]" />
      <div className="cursor-drift absolute left-[18%] top-[38%]">
        <Cursor color="#0ca678" name="Marco" className="relative" />
      </div>
    </div>
  );
}
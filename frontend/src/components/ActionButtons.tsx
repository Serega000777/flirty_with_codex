type Props = {
  onDislike: () => void;
  onLike: () => void;
  onGift: () => void;
  onRewind: () => void;
  canRewind: boolean;
};

function Btn({ label, onClick, large }: { label: string; onClick: () => void; large?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`btn-outline flex items-center justify-center rounded-full ${large ? "h-16 w-16 text-2xl" : "h-14 w-14 text-xl"}`}
    >
      {label}
    </button>
  );
}

export default function ActionButtons({ onDislike, onLike, onGift, onRewind, canRewind }: Props) {
  return (
    <div className="absolute inset-x-0 bottom-6 flex items-center justify-center gap-4">
      <Btn label="↩" onClick={onRewind} />
      <Btn label="❌" onClick={onDislike} />
      <Btn label="❤️" onClick={onLike} large />
      <Btn label="🎁" onClick={onGift} />
      <button onClick={onRewind} disabled={!canRewind} className="sr-only">rewind</button>
    </div>
  );
}

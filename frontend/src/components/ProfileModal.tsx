type Props = {
  open: boolean;
  onClose: () => void;
  profile?: {
    name?: string;
    age?: number;
    bio?: string;
    photos?: string[];
  };
  onLike: () => void;
  onChat: () => void;
};

export default function ProfileModal({ open, onClose, profile, onLike, onChat }: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 p-4" onClick={onClose}>
      <div className="mx-auto mt-8 max-w-md rounded-3xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
        <img
          src={profile?.photos?.[0] || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800"}
          className="h-64 w-full rounded-2xl object-cover"
        />
        <h3 className="mt-3 text-xl font-semibold">{profile?.name || "Пользователь"}{profile?.age ? `, ${profile.age}` : ""}</h3>
        <p className="mt-2 text-sm text-zinc-600">{profile?.bio || "Описание отсутствует"}</p>
        <div className="mt-4 flex gap-3">
          <button className="btn-brand rounded-xl px-4 py-2" onClick={onChat}>Начать чат</button>
          <button className="btn-brand rounded-xl px-4 py-2" onClick={onLike}>Like</button>
        </div>
      </div>
    </div>
  );
}

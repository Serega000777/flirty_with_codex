type Props = {
  profile?: {
    name?: string;
    age?: number;
    bio?: string;
    photos?: string[];
  };
};

export default function MatchingCard({ profile }: Props) {
  const photo = profile?.photos?.[0] || "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=700";
  return (
    <div className="relative h-[68vh] min-h-[460px] overflow-hidden rounded-3xl">
      <img src={photo} alt={profile?.name || "profile"} className="h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <div className="absolute bottom-5 left-5 text-white">
        <h2 className="text-2xl font-semibold">{profile?.name || "Пользователь"}{profile?.age ? `, ${profile.age}` : ""}</h2>
        <p className="mt-2 max-w-md text-sm text-white/85">{profile?.bio || "Профиль появится после получения кандидатов."}</p>
      </div>
    </div>
  );
}

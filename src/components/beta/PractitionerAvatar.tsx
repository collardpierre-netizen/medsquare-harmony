import { cn } from "@/lib/utils";
import { initials } from "@/lib/beta";

interface Props {
  p: { first_name: string; last_name: string; avatar_url?: string | null };
  size?: number;
  className?: string;
}

const PractitionerAvatar = ({ p, size = 56, className }: Props) => (
  <div
    className={cn("shrink-0 rounded-full overflow-hidden bg-[#DCE8E0] text-[#084734] grid place-items-center font-display font-semibold", className)}
    style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
  >
    {p.avatar_url ? (
      <img src={p.avatar_url} alt="" className="h-full w-full object-cover" loading="lazy" />
    ) : (
      <span aria-hidden="true">{initials(p)}</span>
    )}
  </div>
);

export default PractitionerAvatar;

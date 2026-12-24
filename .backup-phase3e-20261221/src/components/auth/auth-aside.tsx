import {
  CircleCheck,
  MapPin,
  ShieldCheck,
  Store,
  type LucideIcon,
} from "lucide-react";

interface AuthAsideProps {
  variant: "login" | "register";
}

const content: Record<
  AuthAsideProps["variant"],
  {
    eyebrow: string;
    title: string;
    accent: string;
    copy: string;
    points: Array<{ icon: LucideIcon; text: string }>;
    noteTitle: string;
    note: string;
  }
> = {
  login: {
    eyebrow: "One account. Two ways to trade.",
    title: "Shop the city.",
    accent: "Grow your business.",
    copy: "Sign in once to manage your profile, your seller application and every shop you own or help run.",
    points: [
      { icon: ShieldCheck, text: "Role-based access keeps each workspace separate." },
      { icon: Store, text: "One identity works for buying and selling." },
      { icon: MapPin, text: "Built for Rwanda, with one account for shopping and selling." },
    ],
    noteTitle: "How access works",
    note: "Every account starts as a customer. Seller access is added after review. Admin access is never self-assigned.",
  },
  register: {
    eyebrow: "Open your shop on Weitrade",
    title: "Your storefront starts",
    accent: "with one account.",
    copy: "Create your profile now. Apply to sell when you are ready, get reviewed by an administrator and launch your shop at your own /shop/ address.",
    points: [
      { icon: CircleCheck, text: "Create one account for shopping and selling." },
      { icon: Store, text: "Apply to sell from day one." },
      { icon: MapPin, text: "Reach customers across Rwanda from one storefront." },
    ],
    noteTitle: "How seller access works",
    note: "Every account starts as a customer. Your seller application is reviewed by an administrator before you can build a shop and submit it for approval.",
  },
};

export function AuthAside({ variant }: AuthAsideProps) {
  const item = content[variant];

  return (
    <aside className="noise-panel relative hidden overflow-hidden p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-12">
      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-0 opacity-[0.12] [mask-image:linear-gradient(to_bottom_left,black,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full border border-white/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-12 size-48 rounded-full border border-accent-300/25"
      />

      <div className="relative">
        <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-200">
          <span aria-hidden="true" className="h-px w-5 bg-accent-300" />
          {item.eyebrow}
        </p>
        <h2 className="mt-5 font-display text-[2.35rem] font-extrabold leading-[1.06] tracking-[-0.04em] text-white xl:text-[2.75rem]">
          {item.title}
          <br />
          <span className="font-editorial font-medium italic tracking-[-0.02em] text-accent-200">
            {item.accent}
          </span>
        </h2>
        <p className="mt-5 max-w-md text-[0.9375rem] leading-relaxed text-brand-50/75">
          {item.copy}
        </p>
      </div>

      <ul className="relative mt-10 space-y-4">
        {item.points.map((point) => {
          const Icon = point.icon;
          return (
            <li key={point.text} className="flex items-start gap-3 text-sm text-brand-50/85">
              <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.07] text-accent-200">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="pt-1.5 leading-relaxed">{point.text}</span>
            </li>
          );
        })}
      </ul>

      <div className="relative mt-10 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-200">
          {item.noteTitle}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-brand-50/75">{item.note}</p>
      </div>
    </aside>
  );
}

/** The centred column shared by sign in, sign up, password reset and business setup. */
export function AuthCard(props: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="auth w-[380px] max-w-full">
      <div className="mb-8 flex items-center justify-center gap-2 text-xl font-bold">
        <span className="btn-accent grid size-9 place-items-center rounded-xl bg-[#e07b16] text-white">
          B
        </span>
        BizPilot
      </div>
      <h1 className="text-center text-3xl font-bold">{props.title}</h1>
      <div className="mt-2 mb-6 text-center text-sm text-(--muted)">{props.subtitle}</div>
      {props.children}
    </div>
  );
}

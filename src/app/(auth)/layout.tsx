import Image from "next/image";
import { Brand, Pill } from "@/components/studio/ui";
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="mf-auth">
      <aside className="mf-auth-side" aria-hidden="true">
        <Brand />
        <div className="auth-message">
          <Pill tone="rose">あなたの日本語ノート</Pill>
          <h2>
            A little practice.
            <br />A lot of possibility.
          </h2>
          <p>Pick up where you left off and make your next page count.</p>
        </div>
        <Image
          src="/brand/sakura_avatar.png"
          alt=""
          width={1024}
          height={1024}
          className="auth-mascot"
          priority
        />
      </aside>
      <section className="mf-auth-main">
        <div className="mf-auth-card">
          <div className="mf-auth-mobile-brand">
            <Brand />
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}

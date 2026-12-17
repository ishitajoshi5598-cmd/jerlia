import { Layout } from "../components/Layout";
import { LinkButton } from "../components/LinkButton";

type Props = {
  title: string;
  description?: string;
  children?: React.ReactNode;
};

export function InfoPage({ title, description, children }: Props) {
  return (
    <Layout>
      <main className="container-page py-12 md:py-20">
        <p className="label-caps">Jerlia</p>
        <h1 className="mt-4 font-serif text-5xl font-medium leading-[1.02] tracking-[-0.01em] text-ink-900 md:text-6xl">
          {title}
        </h1>
        {description && <p className="mt-5 max-w-2xl text-base leading-7 text-ink-700">{description}</p>}
        <div className="mt-10 max-w-3xl border-t border-gold/60 pt-8">
          <div className="space-y-4 text-sm leading-7 text-ink-700">
            {children ?? (
              <p>
                This page is a placeholder for now. Final details will be added in a future update.
              </p>
            )}
          </div>
        </div>
        <div className="mt-10">
          <LinkButton to="/rings" variant="secondary">Explore rings</LinkButton>
        </div>
      </main>
    </Layout>
  );
}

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
        <h1 className="mt-4 text-4xl font-semibold tracking-[-0.03em] text-ink-900 md:text-6xl">{title}</h1>
        {description && <p className="mt-5 max-w-2xl text-base leading-7 text-ink-700">{description}</p>}
        <div className="mt-10 max-w-3xl border-y border-line py-8">
          <p className="label-caps">Placeholder content</p>
          <div className="mt-4 space-y-4 text-sm leading-7 text-ink-700">
            {children ?? (
              <p>
                This page is a placeholder for now. Final details will be added in a future update.
              </p>
            )}
          </div>
        </div>
        <div className="mt-10">
          <LinkButton to="/rings" variant="secondary">Browse rings</LinkButton>
        </div>
      </main>
    </Layout>
  );
}

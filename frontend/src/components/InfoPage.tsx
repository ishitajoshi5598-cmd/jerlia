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
        <h1 className="mt-4 font-display text-4xl leading-[1.04] text-midnight sm:text-5xl md:text-6xl">
          {title}
        </h1>
        <div className="mt-5">
          <span className="block h-px w-12 bg-champagne" aria-hidden="true" />
        </div>
        {description && <p className="mt-5 max-w-2xl text-base leading-7 text-stone">{description}</p>}
        <div className="mt-10 max-w-3xl border-t border-champagne/60 pt-8">
          <div className="space-y-4 text-sm leading-7 text-stone">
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

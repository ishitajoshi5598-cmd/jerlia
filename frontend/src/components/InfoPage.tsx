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
      <main className="container-page py-14 md:py-20">
        <p className="text-xs tracking-wideish uppercase text-ink-500">Jerlia</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">{title}</h1>
        {description && <p className="mt-5 max-w-2xl text-base leading-8 text-ink-700">{description}</p>}
        <div className="mt-8 border border-line bg-ivory-100 p-6 md:p-8 max-w-3xl">
          <p className="text-sm font-medium text-emerald-800">Placeholder content</p>
          <div className="mt-3 text-sm leading-7 text-ink-700 space-y-3">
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

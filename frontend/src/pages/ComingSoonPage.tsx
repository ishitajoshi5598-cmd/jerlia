import { Layout } from "../components/Layout";
import { LinkButton } from "../components/LinkButton";

type Props = {
  title?: string;
  message?: string;
};

export function ComingSoonPage({
  title = "Coming soon",
  message = "We’re putting the finishing touches on this page. In the meantime, you can explore our featured rings on the home page.",
}: Props) {
  return (
    <Layout>
      <main className="container-page py-14 md:py-20">
        <p className="text-xs tracking-wideish uppercase text-ink-500">Jerlia</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">{title}</h1>
        <p className="mt-5 max-w-2xl text-base leading-8 text-ink-700">{message}</p>
        <div className="mt-10 flex flex-wrap gap-4">
          <LinkButton to="/" variant="primary">Back to home</LinkButton>
          <LinkButton to="/rings" variant="secondary">View rings</LinkButton>
        </div>
      </main>
    </Layout>
  );
}

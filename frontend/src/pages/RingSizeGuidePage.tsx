import { Link } from "react-router";
import { Layout } from "../components/Layout";
import { RingSizer, StripMeasure, useSavedSize } from "../components/RingSizer";
import { SIZE_OPTIONS } from "../lib/catalog";
import { circumferenceForSize, diameterForSize, saveSize } from "../lib/ringSize";
import { useDocumentTitle } from "../lib/useDocumentTitle";

export function RingSizeGuidePage() {
  useDocumentTitle("Ring size guide | Jerlia", { canonicalPath: "/ring-size-guide" });
  const saved = useSavedSize();

  return (
    <Layout>
      <main className="pb-4">
        <div className="container-page grid gap-6 pb-10 pt-6 md:pb-14 md:pt-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <h1 className="font-display text-4xl leading-[1.04] text-midnight sm:text-5xl md:text-6xl">
              Ring size guide
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-stone">
              Measure a ring you already own on this screen, or your finger with a strip of paper.
              Both take about a minute.
            </p>
          </div>
          {saved ? (
            <p className="text-[15px] leading-6 text-midnight lg:col-span-4 lg:justify-self-end lg:text-right">
              Your saved size is US {saved}.{" "}
              <button
                type="button"
                onClick={() => saveSize(null)}
                className="min-h-[44px] text-stone underline decoration-stone/50 underline-offset-4 hover:text-blue"
              >
                Forget it
              </button>
            </p>
          ) : null}
        </div>

        <RingSizer />

        <section aria-labelledby="strip-heading" className="container-page py-14 sm:py-20">
          <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <h2 id="strip-heading" className="section-title">
                Or use a strip of paper
              </h2>
              <p className="mt-4 max-w-md text-base leading-7 text-stone">
                Wrap a narrow strip round the base of the finger. Mark where it meets, lay it flat
                and measure to the mark. Do it in the evening, when fingers are warm and at their
                largest.
              </p>
            </div>
            <div className="lg:col-span-5 lg:col-start-8 lg:pt-3">
              <StripMeasure />
            </div>
          </div>
        </section>

        <section aria-labelledby="sizes-heading" className="border-t border-line">
          <div className="container-page grid gap-8 py-14 sm:py-20 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <h2 id="sizes-heading" className="section-title">
                The sizes we make
              </h2>
              <p className="mt-4 max-w-sm text-base leading-7 text-stone">
                Need another size, or still unsure?{" "}
                <Link to="/contact" className="text-link text-midnight">
                  Ask us
                </Link>{" "}
                before you order.
              </p>
            </div>
            <table className="w-full border-collapse text-left text-[15px] tabular-nums lg:col-span-7">
              <caption className="sr-only">US ring sizes in millimetres</caption>
              <thead>
                <tr className="border-b border-field">
                  <th scope="col" className="label pb-3 pr-4">
                    US size
                  </th>
                  <th scope="col" className="label pb-3 pr-4">
                    Across the inside
                  </th>
                  <th scope="col" className="label pb-3">
                    Around the inside
                  </th>
                </tr>
              </thead>
              <tbody>
                {SIZE_OPTIONS.map((size) => (
                  <tr key={size} className="border-b border-line">
                    <th scope="row" className="py-3.5 pr-4 font-display text-xl text-midnight">
                      {size}
                    </th>
                    <td className="py-3.5 pr-4 text-midnight">
                      {diameterForSize(Number(size)).toFixed(1)} mm
                    </td>
                    <td className="py-3.5 text-midnight">
                      {circumferenceForSize(Number(size)).toFixed(1)} mm
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </Layout>
  );
}

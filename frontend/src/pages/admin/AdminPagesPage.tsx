import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { OwnPagesList } from "./OwnPagesList";

export function AdminPagesPage() {
  useDocumentTitle("Pages | Jerlia Admin", { noindex: true });
  return (
    <div className="max-w-4xl">
      <h1 className="font-serif text-4xl text-midnight">Pages</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-midnight">
        Add your own pages to the shop. A page stays hidden until you publish it.
      </p>
      <OwnPagesList />
    </div>
  );
}

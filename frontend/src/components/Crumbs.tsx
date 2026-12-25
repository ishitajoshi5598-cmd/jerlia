import { Fragment } from "react";
import { Link } from "react-router";

export function Crumbs({ trail, here }: { trail: { label: string; to: string }[]; here: string }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-stone">
      <ol className="flex min-w-0 items-center gap-1 whitespace-nowrap">
        {[{ label: "Home", to: "/" }, ...trail].map((crumb) => (
          <Fragment key={crumb.to}>
            <li className="shrink-0">
              <Link
                to={crumb.to}
                className="inline-flex min-h-[44px] items-center pr-1 transition-colors hover:text-blue"
              >
                {crumb.label}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
          </Fragment>
        ))}
        <li className="min-w-0 truncate px-1 text-midnight" aria-current="page">
          {here}
        </li>
      </ol>
    </nav>
  );
}

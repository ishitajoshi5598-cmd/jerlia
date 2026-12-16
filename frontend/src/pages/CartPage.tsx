import { useEffect, useState } from "react";
import { Layout } from "../components/Layout";
import { Link } from "react-router-dom";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { CART_UPDATED_EVENT, cartCount, readCart } from "../lib/cart";

export function CartPage() {
  useDocumentTitle("Cart | Jerlia");
  const [count, setCount] = useState(() => cartCount(readCart()));

  useEffect(() => {
    const sync = () => setCount(cartCount(readCart()));
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener(CART_UPDATED_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(CART_UPDATED_EVENT, sync);
    };
  }, []);

  return (
    <Layout>
      <main className="container-page py-14 md:py-20">
        <p className="text-xs tracking-wideish uppercase text-ink-500">Your selection</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">Cart</h1>
        <p className="mt-5 max-w-2xl text-base leading-8 text-ink-700">
          {count === 0
            ? "Your cart is empty. Shopping and checkout will be available in a future update."
            : `You have ${count} item${count === 1 ? "" : "s"} in your cart. Checkout will be available in a future update.`}
        </p>
        <div className="mt-8 border border-line bg-ivory-100 p-6 max-w-2xl">
          <p className="text-sm text-ink-700">Item count: <span className="text-ink-900">{count}</span></p>
        </div>
        <div className="mt-10">
          <Link to="/rings" className="inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700">
            Browse rings
          </Link>
        </div>
      </main>
    </Layout>
  );
}

"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { quote, type ShippingShop } from "@/lib/shipping";
import { Estimate, T, useText } from "@/components/preferences";
import { regions, money, totals } from "@/lib/markets";
import { useActionState, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, UserRound } from "lucide-react";
import { checkoutAction } from "@/lib/orders/actions";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function CheckoutForm({
  shops = [],
  name,
  email,
  idempotencyKey,
  initialError,
  items,
  children,
}: {
  shops?: ShippingShop[];
  name: string;
  email: string;
  idempotencyKey: string;
  initialError: boolean;
  items: ReactNode;
  children: ReactNode;
}) {
  const localize = translator(useLocale());

  const [values, setValues] = useState({
    contactName: name,
    contactEmail: email,
    contactPhone: "",
    deliveryCountry: "RW",
    deliveryAddress: "",
    deliveryNotes: "",
  });
  const t = useText();
  const charges = shops.map((shop) => quote(shop, values.deliveryCountry));
  const blocked = charges.some((c) => !c.allowed);
  const [message, submit, pending] = useActionState(
    async (_previous: string, data: FormData) => checkoutAction(data),
    initialError ? "Check your order details before trying again." : "",
  );
  function field(key: keyof typeof values) {
    return {
      id: key,
      name: key,
      value: values[key],
      className: "text-base",
      onChange: (
        event: React.ChangeEvent<
          HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        >,
      ) => {
        const value = event.currentTarget.value;
        setValues((prev) => ({ ...prev, [key]: value }));
      },
    };
  }
  return (
    <form
      action={submit}
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]"
    >
      <fieldset disabled={pending} className="min-w-0 space-y-6">
        <legend className="sr-only">{localize("Order details")}</legend>
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
        <section className="space-y-4 rounded-panel border border-line bg-white p-4 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            <UserRound size={20} className="text-clay" aria-hidden="true" />{" "}
            <T id="Contact details" />
          </h2>
          <Field htmlFor="contactName" label={t("Full name")}>
            <Input
              {...field("contactName")}
              autoComplete="name"
              minLength={2}
              maxLength={120}
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field htmlFor="contactEmail" label={t("Email")}>
              <Input
                {...field("contactEmail")}
                autoComplete="email"
                type="email"
                maxLength={254}
                required
              />
            </Field>
            <Field htmlFor="contactPhone" label={t("Phone")} optional>
              <Input
                {...field("contactPhone")}
                autoComplete="tel"
                type="tel"
                maxLength={40}
              />
            </Field>
          </div>
        </section>
        <section className="space-y-4 rounded-panel border border-line bg-white p-4 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            <MapPin size={20} className="text-clay" aria-hidden="true" />{" "}
            <T id="Delivery details" />
          </h2>
          <Field
            htmlFor="deliveryCountry"
            label={t("Delivery country or territory")}
            hint={t(
              "Confirm international delivery and any fees with each seller.",
            )}
          >
            <select
              {...field("deliveryCountry")}
              className="w-full rounded-xl border border-line bg-white p-3"
              autoComplete="country"
              required
            >
              {regions.map((r) => (
                <option key={r.code} value={r.code}>
                  {localize.region(r.code, r.name)}
                </option>
              ))}
            </select>
          </Field>
          <Field
            htmlFor="deliveryAddress"
            label={t("Delivery address")}
            hint={t(
              "Include street, city, region and postal code if applicable.",
            )}
          >
            <Textarea
              {...field("deliveryAddress")}
              aria-describedby="deliveryAddress-hint"
              autoComplete="street-address"
              minLength={5}
              maxLength={495}
              required
            />
          </Field>
          <Field htmlFor="deliveryNotes" label={t("Delivery notes")} optional>
            <Textarea {...field("deliveryNotes")} rows={3} maxLength={1000} />
          </Field>
        </section>
      </fieldset>
      <div className="min-w-0 space-y-5">
        {items}
        {children}
        {charges.length > 0 && (
          <section
            aria-live="polite"
            className="min-w-0 space-y-3 rounded-panel border border-line bg-surface p-5"
          >
            <h2 className="market-title">
              <T id="Shipping" />
            </h2>
            <input
              type="hidden"
              name="quotes"
              value={JSON.stringify(
                Object.fromEntries(
                  charges.map((c) => [c.id, [c.subtotal, c.fee]]),
                ),
              )}
            />
            {charges.map((c) => (
              <div
                key={c.id}
                className="wrap-anywhere border-b border-line pb-3 text-sm"
              >
                <strong>{c.name}</strong>
                <p>
                  {!c.allowed ? (
                    <span role="alert" className="text-danger-700">
                      <T id="Destination unavailable" />
                    </span>
                  ) : c.fee === null ? (
                    <T id="Quote separately" />
                  ) : c.fee === 0 ? (
                    <T id="Free shipping" />
                  ) : (
                    money(c.fee, c.currency)
                  )}
                </p>
              </div>
            ))}
            {!blocked && (
              <>
                <p className="text-sm text-muted">
                  <T id="Total including known fees" />
                </p>
                <strong className="block wrap-anywhere text-xl">
                  {totals(charges, (c) => c.total)}
                </strong>
                <Estimate
                  rows={charges.map((c) => ({
                    currency: c.currency,
                    value: c.total,
                  }))}
                />
              </>
            )}
          </section>
        )}
        {message && (
          <Alert variant="error" title={localize("Checkout needs attention")}>
            {localize(message)}{" "}
            <Link className="underline" href="/customer/orders">
              {localize("Review orders")}
            </Link>
          </Alert>
        )}
        <Button
          type="submit"
          size="lg"
          disabled={pending || blocked}
          className="w-full bg-clay hover:bg-clay-dark"
        >
          {pending ? t("Placing order…") : t("Place order")}{" "}
          <ArrowRight size={17} aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}

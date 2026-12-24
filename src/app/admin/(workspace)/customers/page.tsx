import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";

import Link from "next/link";

import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminCustomers } from "@/lib/data/admin";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Customers") };
}

interface CustomersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminCustomersPage({
  searchParams,
}: CustomersPageProps) {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/customers");
  const params = await searchParams;
  const search =
    typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const result = await getAdminCustomers(search || null);

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Marketplace")}
        title={localize("Customers")}
        description={localize(
          "Registered accounts and their role assignments. Payments and order history are managed through order records.",
        )}
      />
      {result.error ? (
        <Alert variant="error">{localize(result.error)}</Alert>
      ) : null}

      <form
        action="/admin/customers"
        method="get"
        role="search"
        className="flex flex-col gap-3 rounded-panel border border-line bg-white p-4 sm:flex-row"
      >
        <input
          name="q"
          aria-label={localize("Search customers")}
          type="search"
          defaultValue={search}
          placeholder={localize("Search by name or email…")}
          className="h-11 min-w-0 flex-1 rounded-card border border-line bg-canvas px-4 text-sm"
        />
        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-800 px-5 text-sm font-semibold text-white"
        >
          {localize("Search")}
        </button>
      </form>

      {result.data.length === 0 ? (
        <EmptyState
          title={localize("No customers found")}
          description={localize("Accounts appear here once users register.")}
        />
      ) : (
        <div className="min-w-0">
          <ul className="grid gap-4 xl:grid-cols-2">
            {result.data.map((customer) => (
              <li
                key={customer.userId}
                className="flex flex-col items-start gap-4 rounded-panel border border-line bg-white p-5 shadow-soft"
              >
                <div className="min-w-0">
                  <Link
                    href={`/admin/customers/${customer.userId}`}
                    className="font-display text-lg font-bold text-brand-900 hover:underline"
                  >
                    {customer.fullName}
                  </Link>
                  <p className="text-xs text-muted">{customer.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {customer.roles.map((role) => (
                    <Badge
                      key={role}
                      variant={role === "admin" ? "accent" : "outline"}
                    >
                      {role}
                    </Badge>
                  ))}
                  <span className="text-xs text-muted">
                    {localize.date(customer.createdAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

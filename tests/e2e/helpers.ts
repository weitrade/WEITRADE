import { test as base } from "@playwright/test";

export const CUSTOMER_A = {
  email: process.env.WEITRADE_TEST_CUSTOMER_A_EMAIL ?? "",
  password: process.env.WEITRADE_TEST_CUSTOMER_A_PASSWORD ?? "",
};

export function hasStagingCreds(): boolean {
  return Boolean(CUSTOMER_A.email && CUSTOMER_A.password);
}

export const test = base.extend({});
export { expect } from "@playwright/test";
import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

export default getRequestConfig(async () => {
  const chosen = (await cookies()).get("wt-lang")?.value;
  return {
    locale: chosen === "fr" || chosen === "sw" ? chosen : "en",
    messages: {},
    timeZone: "Africa/Kigali",
  };
});

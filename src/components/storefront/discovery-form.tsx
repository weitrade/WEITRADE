"use client";

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";

/** Keep native GET navigation and the server fallback for non-JavaScript clients. */
export function DiscoveryForm(props: ComponentPropsWithoutRef<"form">) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    function clean({ formData }: FormDataEvent) {
      for (const field of ["country", "currency"]) {
        if (formData.get(field) === "") formData.delete(field);
      }
    }
    form.addEventListener("formdata", clean);
    return () => form.removeEventListener("formdata", clean);
  }, []);
  return <form {...props} ref={ref} />;
}

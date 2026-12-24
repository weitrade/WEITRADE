# Weitrade localization

The language selector offers English, French and Kiswahili. The wt-lang cookie controls the server locale. Preferences mirrors it locally, sets the document language and refreshes server components. Currency and theme remain independent.

## Adding copy

- Import translator from @/i18n/translate. Pass useLocale() from next-intl in synchronous components or await getLocale() from next-intl/server in async server components.
- Keep the English source string as the key in src/i18n/catalog.ts. Supply French first and Kiswahili second. Existing common phrases in phrases.ts take precedence. Missing translations fall back to English.
- Use localize.format with numbered placeholders for dynamic values. Preserve every placeholder. Never translate submitted content, shop names, identifiers, form values or permissions.
- Keep validation rules and server responses stable. Translate errors on display. For a new parameterized validation message, add a template, check the matcher in translate.ts and include a regression test.
- Keep notification data unchanged. Translate known events at presentation time and keep message previews verbatim.
- Clerk uses supplied English and French resources and a local Swahili resource. Preserve Clerk interpolation syntax. Review changes to the upstream English resource on upgrades. Provider-managed email and SMS templates are configured separately.

## Verification

Run npm run test:unit, npm run test:db, npm run check and npm run build. Check language switching after hydration with a partially filled onboarding form. Inspect narrow screens and keyboard navigation in each locale. Review machine-assisted translations with fluent speakers before release, especially security, payments and moderation copy.


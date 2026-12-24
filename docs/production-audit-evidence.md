# Database comparison evidence

[Cutover and recovery plan](production-readiness.md) · 23 December 2026 UTC

Both targets reported PostgreSQL 17.12 and transaction_read_only = on. Explicit Supabase CLI targets, separate SELECT snapshots beginning 2026-12-23 07:47:53.842398+00 and 2026-12-23 07:47:55.796473+00. Counts and catalog checks were separate transactions, so repeat under a write freeze. No personal rows, token values, raw function bodies or storage contents are included.

## Migration by migration

The version and name must agree. Each file fingerprint below is SHA-256 over local bytes. For the content comparison, local text and joined remote statement arrays were compared by MD5 after removing whitespace and semicolons to tolerate SQL splitting. This is a drift screen, not byte equality or proof of semantic equivalence. The two hosted histories also agree on the exact newline-joined statement hashes for all shared versions. Catalog checks below are independent of that history.

| Local migration | Statements in staging | Production | Staging |
|---|---:|---|---|
| [20261219000100_foundation_schema.sql](../supabase/migrations/20261219000100_foundation_schema.sql) | 46 | Match | Match |
| [20261219000200_foundation_rls_policies.sql](../supabase/migrations/20261219000200_foundation_rls_policies.sql) | 84 | Match | Match |
| [20261219000300_phase1_1_self_scoped_helpers.sql](../supabase/migrations/20261219000300_phase1_1_self_scoped_helpers.sql) | 58 | Match | Match |
| [20261219000400_phase2_seller_shop_fields.sql](../supabase/migrations/20261219000400_phase2_seller_shop_fields.sql) | 44 | Match | Match |
| [20261219000500_phase2_shop_media_storage.sql](../supabase/migrations/20261219000500_phase2_shop_media_storage.sql) | 1 | Match | Match |
| [20261219000600_add_changes_requested_status.sql](../supabase/migrations/20261219000600_add_changes_requested_status.sql) | 1 | Match | Match |
| [20261219000700_add_draft_seller_status.sql](../supabase/migrations/20261219000700_add_draft_seller_status.sql) | 1 | Match | Match |
| [20261219000800_phase2_application_workflow.sql](../supabase/migrations/20261219000800_phase2_application_workflow.sql) | 21 | Match | Match |
| [20261219000900_admin_security_audit.sql](../supabase/migrations/20261219000900_admin_security_audit.sql) | 22 | Match | Match |
| [20261219001000_security_and_role_remediation.sql](../supabase/migrations/20261219001000_security_and_role_remediation.sql) | 53 | Match | Match |
| [20261221000100_phase3_product_catalogue.sql](../supabase/migrations/20261221000100_phase3_product_catalogue.sql) | 79 | Match | Match |
| [20261221000200_phase3_product_assets_storage.sql](../supabase/migrations/20261221000200_phase3_product_assets_storage.sql) | 1 | Match | Match |
| [20261222000100_phase4_cart_orders.sql](../supabase/migrations/20261222000100_phase4_cart_orders.sql) | 71 | Match | Match |
| [20261223000100_phase5_seller_business.sql](../supabase/migrations/20261223000100_phase5_seller_business.sql) | 79 | Match | Match |
| [20261223000200_phase5_aal2_hardening.sql](../supabase/migrations/20261223000200_phase5_aal2_hardening.sql) | 34 | Match | Match |
| [20261223000300_stage4_customer_engagement.sql](../supabase/migrations/20261223000300_stage4_customer_engagement.sql) | 51 | Match | Match |
| [20261223000400_stage4_notification_recipients.sql](../supabase/migrations/20261223000400_stage4_notification_recipients.sql) | 3 | Match | Match |
| [20261224000100_clerk_auth_identity.sql](../supabase/migrations/20261224000100_clerk_auth_identity.sql) | 419 | Absent | Match |
| [20261224000200_delivery_commissions.sql](../supabase/migrations/20261224000200_delivery_commissions.sql) | 8 | Absent | Match |
| [20261224000300_subscription_entitlements.sql](../supabase/migrations/20261224000300_subscription_entitlements.sql) | 18 | Absent | Match |
| [20261224000400_clerk_actor_defaults.sql](../supabase/migrations/20261224000400_clerk_actor_defaults.sql) | 3 | Absent | Match |
| [20261224000500_shop_asset_owner_reads.sql](../supabase/migrations/20261224000500_shop_asset_owner_reads.sql) | 1 | Absent | Match |

## Counts and integrity

Rows unless the label denotes bytes. Authentication identities in staging live in Clerk. No legacy auth row is expected there. Storage counts are metadata only.

| Metric | Production | Staging |
|---|---:|---:|
| audit_logs | 16 | 12 |
| cart_items | 0 | 0 |
| carts | 0 | 0 |
| commission_records | 2 | 0 |
| conversation_messages | 2 | 0 |
| conversations | 1 | 0 |
| notifications | 17 | 2 |
| order_items | 6 | 0 |
| orders | 5 | 1 |
| product_favourites | 0 | 0 |
| product_images | 0 | 1 |
| product_views | 68 | 0 |
| products | 6 | 2 |
| profiles | 4 | 6 |
| seller_profiles | 2 | 2 |
| seller_review_notes | 0 | 0 |
| seller_subscriptions | 1 | 0 |
| shop_members | 2 | 5 |
| shop_review_notes | 0 | 0 |
| shop_visits | 46 | 0 |
| shops | 2 | 3 |
| sponsored_listings | 0 | 0 |
| subscription_plans | 3 | 0 |
| user_roles | 7 | 9 |
| auth_users | 4 | 0 |
| admins | 1 | 1 |
| sellers | 2 | 2 |
| customers | 4 | 6 |
| legacy_profiles | 4 | 0 |
| missing_commissions | 0 | 0 |
| nonstandard_fonts | 0 | 0 |
| shop_objects | 0 | 0 |
| product_objects | 0 | 1 |
| missing_files | 0 | 0 |
| orphan_roles | 0 | 0 |
| active_subscriptions | 1 | 0 |
| enum_deps | 0 | 0 |
| pending_approvals | 0 | 0 |
| public_bytes | 1409024 | 1196032 |
| database_bytes | 15013555 | 14571187 |
| audit_targets | 16 | 12 |
| branded_shops | 0 | 0 |
| delivered | 2 | 0 |
| ineligible_active | 0 | 0 |
| invalid_indexes | 0 | 0 |
| ledger_mismatch | 0 | 0 |
| missing_owner | 0 | 0 |
| no_legacy_auth | 0 | 6 |
| observed | 2026-12-23 07:50:52.015338+00 | 2026-12-23 07:50:54.167363+00 |
| reversed | 1 | 0 |
| unpinned_definers | 0 | 0 |
| unvalidated | 0 | 0 |
| verified_legacy_admin_factors | 1 | 0 |

Ledger mismatch checks shop, gross and the sum of fee plus seller earnings. It does not reconstruct historic rates. The enum dependency check counts normal dependencies only. Unpinned definers counts missing search_path settings, not correctness of individual bodies.

## Catalog coverage

“Changed” means a common key with a different definition or privilege fingerprint. Replaced signatures appear in both one-sided columns. Function SQL hashes use pg_get_functiondef with carriage returns removed. Column entries compare type, nullability, default, identity and generated flags. Table entries compare owner, row security, forced row security and replica identity. ACL entries compare raw catalog permission lists. Column ACLs below count explicit overrides. Policies include public and Storage. Trigger scope includes public tables and auth.users.

| Object class | Production | Staging | Production only | Staging only | Changed |
|---|---:|---:|---:|---:|---:|
| bucket | 2 | 2 | 0 | 0 | 0 |
| column | 255 | 255 | 0 | 0 | 25 |
| constraint | 187 | 163 | 24 | 0 | 1 |
| enum | 8 | 7 | 1 | 0 | 0 |
| execute | 66 | 74 | 6 | 14 | 1 |
| extension | 5 | 5 | 0 | 0 | 0 |
| index | 77 | 77 | 0 | 0 | 0 |
| policy | 82 | 83 | 0 | 1 | 35 |
| table | 24 | 24 | 0 | 0 | 0 |
| trigger | 32 | 35 | 0 | 3 | 0 |
| acl | 25 | 25 | 0 | 0 | 2 |
| column_acl | 72 | 72 | 0 | 0 | 1 |
| event_trigger | 7 | 6 | 1 | 0 | 0 |
| publication | 1 | 1 | 0 | 0 | 0 |
| defaults | 6 | 6 | 0 | 0 | 0 |
| function_sql | 66 | 74 | 6 | 14 | 53 |

## Differences by object

Private values omitted. Function bodies and policy expressions are represented by change status only. Execute flags are ordered anon, authenticated, service_role. For ACL codes see [PostgreSQL privileges](https://www.postgresql.org/docs/17/ddl-priv.html). The extra production event trigger is enabled. Do not delete it to match staging.

### column

- `audit_logs.actor_id` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `audit_logs.entity_id` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `carts.user_id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`
- `conversation_messages.sender_id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`
- `conversations.customer_id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`
- `notifications.recipient_id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`
- `orders.cancelled_by` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `orders.customer_id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`
- `product_favourites.user_id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`
- `product_images.uploaded_by` — `uuid/YES/auth.uid()/NO/NEVER` → `text/YES/current_app_user_id()/NO/NEVER`
- `product_views.visitor_id` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `products.created_by` — `uuid/YES/auth.uid()/NO/NEVER` → `text/YES/current_app_user_id()/NO/NEVER`
- `products.suspended_by` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `profiles.id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`
- `seller_profiles.reviewed_by` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `seller_profiles.user_id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`
- `seller_review_notes.created_by` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `seller_subscriptions.cancelled_by` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `shop_members.user_id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`
- `shop_review_notes.created_by` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `shop_visits.visitor_id` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `shops.owner_id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`
- `sponsored_listings.approved_by` — `uuid/YES/NO/NEVER` → `text/YES/NO/NEVER`
- `user_roles.granted_by` — `uuid/YES/auth.uid()/NO/NEVER` → `text/YES/current_app_user_id()/NO/NEVER`
- `user_roles.user_id` — `uuid/NO/NO/NEVER` → `text/NO/NO/NEVER`

### constraint

- `audit_logs.audit_logs_actor_id_fkey` — Production only
- `carts.carts_user_id_fkey` — Production only
- `conversation_messages.conversation_messages_sender_id_fkey` — Production only
- `conversations.conversations_customer_id_fkey` — Production only
- `notifications.notifications_recipient_id_fkey` — Production only
- `orders.orders_cancelled_by_fkey` — Production only
- `orders.orders_customer_id_fkey` — Production only
- `product_favourites.product_favourites_user_id_fkey` — Production only
- `product_images.product_images_path_format` — Changed
- `product_images.product_images_uploaded_by_fkey` — Production only
- `product_views.product_views_visitor_id_fkey` — Production only
- `products.products_created_by_fkey` — Production only
- `products.products_suspended_by_fkey` — Production only
- `profiles.profiles_id_fkey` — Production only
- `seller_profiles.seller_profiles_reviewed_by_fkey` — Production only
- `seller_profiles.seller_profiles_user_id_fkey` — Production only
- `seller_review_notes.seller_review_notes_created_by_fkey` — Production only
- `seller_subscriptions.seller_subscriptions_cancelled_by_fkey` — Production only
- `shop_members.shop_members_user_id_fkey` — Production only
- `shop_review_notes.shop_review_notes_created_by_fkey` — Production only
- `shop_visits.shop_visits_visitor_id_fkey` — Production only
- `shops.shops_owner_id_fkey` — Production only
- `sponsored_listings.sponsored_listings_approved_by_fkey` — Production only
- `user_roles.user_roles_granted_by_fkey` — Production only
- `user_roles.user_roles_user_id_fkey` — Production only

### enum

- `theme_tier` — `standard,premium` → Absent

### execute

- `admin_set_user_role(uuid,app_role,boolean,text)` — `f/t/t` → Absent
- `can_manage_shop(uuid,uuid)` — `f/f/t` → Absent
- `enforce_product_quota()` — `t/t/t` → `f/f/t`
- `has_role(uuid,app_role)` — `f/f/t` → Absent
- `is_admin(uuid)` — `f/f/t` → Absent
- `is_shop_member(uuid,uuid)` — `f/f/t` → Absent
- `rls_auto_enable()` — `t/t/t` → Absent
- `admin_set_user_role(text,app_role,boolean,text)` — Absent → `f/t/t`
- `can_manage_shop(uuid,text)` — Absent → `f/f/t`
- `check_sponsored_entitlement()` — Absent → `f/f/t`
- `check_storefront_font()` — Absent → `f/f/t`
- `current_app_user_id()` — Absent → `t/t/t`
- `effective_seller_plan(text)` — Absent → `f/f/t`
- `ensure_current_user_profile(text,text)` — Absent → `f/t/t`
- `has_role(text,app_role)` — Absent → `f/f/t`
- `is_admin(text)` — Absent → `f/f/t`
- `is_shop_member(uuid,text)` — Absent → `f/f/t`
- `record_delivery_commission()` — Absent → `f/f/f`
- `shop_entitlements(uuid)` — Absent → `f/t/t`
- `storefront_font(uuid)` — Absent → `t/t/t`
- `write_delivery_commission(orders)` — Absent → `f/f/f`

### policy

- `public.cart_items.Cart items: owner can delete` — Changed
- `public.cart_items.Cart items: owner can insert` — Changed
- `public.cart_items.Cart items: owner can read` — Changed
- `public.cart_items.Cart items: owner can update` — Changed
- `public.carts.Carts: owner can delete` — Changed
- `public.carts.Carts: owner can insert` — Changed
- `public.carts.Carts: owner can read` — Changed
- `public.carts.Carts: owner can update` — Changed
- `public.conversation_messages.Messages: participants can insert` — Changed
- `public.conversation_messages.Messages: participants can mark read` — Changed
- `public.conversation_messages.Messages: participants can read` — Changed
- `public.conversations.Conversations: customer can create` — Changed
- `public.conversations.Conversations: customer can read own` — Changed
- `public.conversations.Conversations: customer or shop manager can update` — Changed
- `public.notifications.Notifications: owner can delete` — Changed
- `public.notifications.Notifications: owner can read` — Changed
- `public.notifications.Notifications: owner can update read_at` — Changed
- `public.order_items.Order items: customer can read own` — Changed
- `public.orders.Orders: customer can read own` — Changed
- `public.product_favourites.Favourites: owner can delete` — Changed
- `public.product_favourites.Favourites: owner can insert` — Changed
- `public.product_favourites.Favourites: owner can read` — Changed
- `public.products.Products: approved seller managers can create draft products` — Changed
- `public.profiles.Profiles: owner or admin can read` — Changed
- `public.profiles.Profiles: owner or admin can update` — Changed
- `public.seller_profiles.Seller profiles: owner can edit application or admin can update` — Changed
- `public.seller_profiles.Seller profiles: owner or admin can read` — Changed
- `public.seller_profiles.Seller profiles: user can apply or admin can insert` — Changed
- `public.seller_review_notes.Seller review notes: applicant or admin can read` — Changed
- `public.shops.Shops: approved sellers can create their own shop` — Changed
- `public.shops.Shops: members and admins can read` — Changed
- `public.user_roles.User roles: owner or admin can read` — Changed
- `storage.objects.Weitrade shop assets: authenticated users delete own folder` — Changed
- `storage.objects.Weitrade shop assets: authenticated users update own folder` — Changed
- `storage.objects.Weitrade shop assets: authenticated users upload own folder` — Changed
- `storage.objects.Weitrade shop assets: read own folder metadata` — Staging only

### trigger

- `orders.orders_record_delivery_commission` — Staging only
- `shops.shops_check_font` — Staging only
- `sponsored_listings.sponsored_check_plan` — Staging only

### acl

- `sponsored_listings` — `{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}` → `{postgres=arwdDxtm/postgres,anon=rdDxtm/postgres,authenticated=rdDxtm/postgres,service_role=arwdDxtm/postgres}`
- `order_number_seq` — `{postgres=rwU/postgres,service_role=rwU/postgres}` → `{postgres=rwU/postgres,anon=rwU/postgres,authenticated=rwU/postgres,service_role=rwU/postgres}`

### column_acl

- `shops.font_family` — `{authenticated=w/postgres}` → `{authenticated=aw/postgres}`

### event_trigger

- `ensure_rls` — `ddl_command_end/O/rls_auto_enable()` → Absent

### function_sql

- `add_to_cart(uuid,integer)` — Changed
- `admin_assign_subscription(uuid,uuid,timestamp with time zone,ti` — Changed
- `admin_cancel_subscription(uuid,text)` — Changed
- `admin_restore_product(uuid,text)` — Changed
- `admin_review_sponsored(uuid,text,text)` — Changed
- `admin_set_seller_status(uuid,seller_status)` — Changed
- `admin_set_seller_status(uuid,seller_status,text)` — Changed
- `admin_set_shop_status(uuid,shop_status)` — Changed
- `admin_set_shop_status(uuid,shop_status,text)` — Changed
- `admin_set_user_role(uuid,app_role,boolean,text)` — Production only
- `admin_suspend_product(uuid,text)` — Changed
- `archive_product(uuid)` — Changed
- `audit_product_created()` — Changed
- `audit_product_status_change()` — Changed
- `audit_seller_status_change()` — Changed
- `audit_shop_status_change()` — Changed
- `audit_user_role_change()` — Changed
- `can_manage_shop(uuid,uuid)` — Production only
- `cancel_order(uuid,text)` — Changed
- `checkout(uuid,text,text,text,text,text)` — Changed
- `clear_cart()` — Changed
- `current_session_is_aal2()` — Changed
- `current_user_can_delete_product_asset(text)` — Changed
- `current_user_can_manage_shop(uuid)` — Changed
- `current_user_can_manage_shop_products(uuid)` — Changed
- `current_user_can_upload_product_asset(text)` — Changed
- `current_user_has_role(app_role)` — Changed
- `current_user_is_aal2_admin()` — Changed
- `current_user_is_admin()` — Changed
- `current_user_is_shop_member(uuid)` — Changed
- `current_user_owns_seller_profile(uuid)` — Changed
- `enforce_product_quota()` — Changed
- `get_or_create_cart()` — Changed
- `guard_shop_owner_membership()` — Changed
- `guard_user_role_changes()` — Changed
- `handle_new_user()` — Changed
- `handle_user_email_updated()` — Changed
- `has_role(uuid,app_role)` — Production only
- `is_admin(uuid)` — Production only
- `is_shop_member(uuid,uuid)` — Production only
- `is_valid_product_asset_path(text)` — Changed
- `notify_on_new_message()` — Changed
- `notify_on_new_order()` — Changed
- `publish_product(uuid)` — Changed
- `record_commission_for_order(uuid)` — Changed
- `record_product_view(uuid)` — Changed
- `record_shop_visit(uuid)` — Changed
- `remove_cart_item(uuid)` — Changed
- `request_sponsored_listing(uuid,uuid,text,timestamp with time zo` — Changed
- `resubmit_seller_application(uuid)` — Changed
- `reverse_commission(uuid,text)` — Changed
- `rls_auto_enable()` — Production only
- `seller_update_order_status(uuid,text)` — Changed
- `set_product_created_by()` — Changed
- `submit_seller_application(uuid)` — Changed
- `submit_shop_for_review(uuid)` — Changed
- `sync_seller_role()` — Changed
- `update_cart_item(uuid,integer)` — Changed
- `validate_product_image_path()` — Changed
- `current_app_user_id()` — Staging only
- `is_admin(text)` — Staging only
- `has_role(text,app_role)` — Staging only
- `is_shop_member(uuid,text)` — Staging only
- `can_manage_shop(uuid,text)` — Staging only
- `admin_set_user_role(text,app_role,boolean,text)` — Staging only
- `ensure_current_user_profile(text,text)` — Staging only
- `shop_entitlements(uuid)` — Staging only
- `storefront_font(uuid)` — Staging only
- `write_delivery_commission(orders)` — Staging only
- `record_delivery_commission()` — Staging only
- `effective_seller_plan(text)` — Staging only
- `check_storefront_font()` — Staging only
- `check_sponsored_entitlement()` — Staging only

## Production foreign keys to auth.users removed by migration 18

- `profiles.profiles_id_fkey` — `FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE`
- `user_roles.user_roles_user_id_fkey` — `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- `user_roles.user_roles_granted_by_fkey` — `FOREIGN KEY (granted_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `seller_profiles.seller_profiles_user_id_fkey` — `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- `seller_profiles.seller_profiles_reviewed_by_fkey` — `FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `shops.shops_owner_id_fkey` — `FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `shop_members.shop_members_user_id_fkey` — `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- `audit_logs.audit_logs_actor_id_fkey` — `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- `shop_review_notes.shop_review_notes_created_by_fkey` — `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `seller_review_notes.seller_review_notes_created_by_fkey` — `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `products.products_created_by_fkey` — `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `products.products_suspended_by_fkey` — `FOREIGN KEY (suspended_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `product_images.product_images_uploaded_by_fkey` — `FOREIGN KEY (uploaded_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `orders.orders_customer_id_fkey` — `FOREIGN KEY (customer_id) REFERENCES auth.users(id) ON DELETE RESTRICT`
- `orders.orders_cancelled_by_fkey` — `FOREIGN KEY (cancelled_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `carts.carts_user_id_fkey` — `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- `seller_subscriptions.seller_subscriptions_cancelled_by_fkey` — `FOREIGN KEY (cancelled_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `sponsored_listings.sponsored_listings_approved_by_fkey` — `FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- `shop_visits.shop_visits_visitor_id_fkey` — `FOREIGN KEY (visitor_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- `product_views.product_views_visitor_id_fkey` — `FOREIGN KEY (visitor_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- `product_favourites.product_favourites_user_id_fkey` — `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- `conversations.conversations_customer_id_fkey` — `FOREIGN KEY (customer_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- `conversation_messages.conversation_messages_sender_id_fkey` — `FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- `notifications.notifications_recipient_id_fkey` — `FOREIGN KEY (recipient_id) REFERENCES auth.users(id) ON DELETE CASCADE`

## Effective role privileges

On both projects, PostgreSQL reported TRUNCATE and TRIGGER for both anon and authenticated on these tables. Default ACLs for tables created by postgres in public also include these rights. No privileged operation was attempted.

- commission_records
- product_views
- seller_subscriptions
- shop_visits
- sponsored_listings
- subscription_plans

## Local file checksums

```text
c40fd5dea5ccd361cf3de1de589cf6bd0b9cf6db215c17a8d09dc087d959a610  20261219000100_foundation_schema.sql
0f5de32e6bdbc89738603b9bfee1eac6603ad6c36eb29861d82fa24895b645ff  20261219000200_foundation_rls_policies.sql
5fed5cd41b93d13cba6d456276e4506e0c8e6ae058f039880bbfe8771b32c61f  20261219000300_phase1_1_self_scoped_helpers.sql
e6b4bdc59916c2fcf7ac0c71ee69a54d4870419caa62b67b718394b3e40a74f0  20261219000400_phase2_seller_shop_fields.sql
b86f6b9bbec2a14a3d7b7b827309431c2b3a12eaa4eb800ce7a493decfcb4b5d  20261219000500_phase2_shop_media_storage.sql
259f5c76cff7745641033bfc5d5150ff3fa3337cf17dc8e8e452b664a0111f5e  20261219000600_add_changes_requested_status.sql
b01e90fbc02ff4dcd68e323ff0a7a6f4253bc4cbb8199e0c5eadba094038141f  20261219000700_add_draft_seller_status.sql
06ae6faeb3b65d080256e29e530a8e6b036e1519d74a31e3a1d6ee350949be26  20261219000800_phase2_application_workflow.sql
321ede499802e584cff76b86e68ef4b766428ea7f8c37f0d7b959121e7c60238  20261219000900_admin_security_audit.sql
0532a330c751e81670152c938977ee3ee96a5ed469c58608ba0f3a8fceb92d25  20261219001000_security_and_role_remediation.sql
11006d48664617d9d8c73a038b10cf8dd8b84b4c9999fa63c6506398252d4228  20261221000100_phase3_product_catalogue.sql
d8fee2484d5a28167c39c0a6f889bc35ce782702c7d5ad05e913e41f2267a11a  20261221000200_phase3_product_assets_storage.sql
e7a26b3b768bcdfae6085e8c5b1aebd44efe21e7417f55aebc720fc3c4568270  20261222000100_phase4_cart_orders.sql
048592eef9cdac39510561302ac382bec24fc7cdab0febc2470c6fd1a24aee6d  20261223000100_phase5_seller_business.sql
db60ddcf4ca1340eb94558884db4edf592ed7d13e8d46fc432b0da735a41db14  20261223000200_phase5_aal2_hardening.sql
0037524ea92c04cdc69c37161891ccd7c36a2043d62894fcfa847c2030804757  20261223000300_stage4_customer_engagement.sql
821e49cc576f8d80711f69f9ecda0c39ce041df7eeec1b25521d87fb5f60d0bb  20261223000400_stage4_notification_recipients.sql
7928dd6a34fa1c4b61ceb69f266a04f87e95451c7351548577c04b2267331237  20261224000100_clerk_auth_identity.sql
d17b5ddce9c57475751f17f8d86d687fa7902e146290cf134de186d090f837ea  20261224000200_delivery_commissions.sql
efe126af7faa0e425f463c9015414133a5628c4ba0765050d4db0b53350dcf23  20261224000300_subscription_entitlements.sql
abf6e322d52b655f838ba5988bf817af0e4591a84962a1e0a9d46f738a23a528  20261224000400_clerk_actor_defaults.sql
59841dcfc6489537235537dd71ce2f46cfb105b2f1bed985d6c9bcaa5d25ab23  20261224000500_shop_asset_owner_reads.sql
```
